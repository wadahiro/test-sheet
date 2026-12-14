#!/usr/bin/env bun
// CLI that previews all testcases.yaml files, found across a directory tree, in a browser.
//
// Usage:
//   bun run src/cli.ts [root directory] [--port <port>] [--exclude <glob>]
//   bun run src/cli.ts [root directory] --out <file>
//
// Recursively scans the root directory and renders every testcases.yaml found as a single
// page, grouped by test suite.
// Without --out, starts a local server. Saving a YAML file (or a referenced guide) triggers
// an automatic reload in any open browser tab.
// With --out <file>, skips the server and writes a single self-contained HTML file instead
// (useful as a CI artifact or for static distribution).
// Each section has a "Copy" button that copies all of its test cases as Markdown
// (handy for pasting into a PR or issue comment).

import { watch } from "fs";
import { dirname, resolve } from "path";
import { loadAllTestSuites, loadLayers, type LayersScope } from "./testCases";
import { generateHtml } from "./html/generate";
import type { LocaleDefinition } from "./html/i18n";
import { loadLocaleFile, localeTemplate } from "./locales";
import { buildResultIndex } from "./testResults";
import { setAssertionNames } from "./assertions";
import { buildSourceIndex, testRoots } from "./testSources";
import { parseAutolinkRules, type AutolinkRule } from "./autolinks";
import { warn, warningCount } from "./warnings";

interface CliArgs {
  rootDir: string;
  port: number;
  outFile: string | null;
  exclude: string[];
  localeFiles: string[];
  autolinks: AutolinkRule[];
  tests: string[];
  results: string[];
  rowLines?: number;
  snippetLines?: number;
  assertionNames: string[];
  layersFile?: string;
  layersScope: LayersScope;
  strict: boolean;
}

function parseArgs(argv: string[]): CliArgs {
  let rootDir = resolve(process.cwd());
  let port = 4300;
  let outFile: string | null = null;
  const exclude: string[] = [];
  const localeFiles: string[] = [];
  const autolinks: AutolinkRule[] = [];
  const tests: string[] = [];
  const results: string[] = [];
  let rowLines: number | undefined;
  let snippetLines: number | undefined;
  const assertionNames: string[] = [];
  let strict = false;
  let layersFile: string | undefined;
  let layersScope: LayersScope = "all";

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--port" || argv[i] === "-p") {
      port = Number(argv[++i]);
    } else if (argv[i] === "--out" || argv[i] === "-o") {
      outFile = argv[++i];
    } else if (argv[i] === "--exclude" || argv[i] === "-e") {
      const pattern = argv[++i];
      if (!pattern) {
        console.error("Error: --exclude requires a glob pattern");
        process.exit(1);
      }
      exclude.push(pattern);
    } else if (argv[i] === "--locale") {
      const file = argv[++i];
      if (!file) {
        console.error("Error: --locale requires a JSON file");
        process.exit(1);
      }
      localeFiles.push(file);
    } else if (argv[i] === "--autolink") {
      const pattern = argv[++i];
      const url = argv[++i];
      if (!pattern || !url) {
        console.error("Error: --autolink requires a pattern and a URL template");
        process.exit(1);
      }
      autolinks.push(...parseAutolinkRules([{ pattern, url }], `--autolink "${pattern}"`));
    } else if (argv[i] === "--tests") {
      const pattern = argv[++i];
      if (!pattern) {
        console.error("Error: --tests requires a directory or glob");
        process.exit(1);
      }
      tests.push(pattern);
    } else if (argv[i] === "--results") {
      const pattern = argv[++i];
      if (!pattern) {
        console.error("Error: --results requires a directory or glob");
        process.exit(1);
      }
      results.push(pattern);
    } else if (argv[i] === "--assertion") {
      const pattern = argv[++i];
      if (!pattern) {
        console.error("Error: --assertion requires a regular expression");
        process.exit(1);
      }
      assertionNames.push(pattern);
    } else if (argv[i] === "--snippet-lines") {
      snippetLines = Number(argv[++i]);
      if (!Number.isInteger(snippetLines) || snippetLines < 10) {
        console.error("Error: --snippet-lines requires a whole number of at least 10");
        process.exit(1);
      }
    } else if (argv[i] === "--row-lines") {
      rowLines = Number(argv[++i]);
      if (!Number.isInteger(rowLines) || rowLines < 4) {
        console.error("Error: --row-lines requires a whole number of at least 4");
        process.exit(1);
      }
    } else if (argv[i] === "--layers-scope") {
      const scope = argv[++i];
      if (scope !== "all" && scope !== "declared") throw new Error("--layers-scope requires all or declared");
      layersScope = scope;
    } else if (argv[i] === "--layers") {
      const file = argv[++i];
      if (!file || file.startsWith("--")) throw new Error("--layers requires a YAML file");
      layersFile = resolve(file);
    } else if (argv[i] === "--strict") {
      strict = true;
    } else if (argv[i] === "--print-locale") {
      // Starting point for a translation: every key, in English, as a locale file
      process.stdout.write(localeTemplate(argv[++i] || "xx"));
      process.exit(0);
    } else if (argv[i] === "-h" || argv[i] === "--help") {
      console.log(`
Usage: bun run src/cli.ts [root directory] [options]

If the root directory is omitted, the current directory is scanned.

Options:
  --port, -p <port>      Server port (default: 4300)
  --out, -o <file>       Skip the server and write a single HTML file instead
  --exclude, -e <glob>   Skip testcases.yaml files whose path matches the glob.
                         Matched relative to the root directory; repeatable.
  --locale <file>        Add a UI language (or adjust a built-in one) from a JSON file.
                         Repeatable. English and Japanese are built in.
  --autolink <pattern> <url>
                         Link text matching the regular expression to the URL template, where
                         {0} is the match and {1}… are its capture groups. Applies to every suite,
                         after each suite's own metadata.autolinks; repeatable.
  --tests <dir|glob>     Search these files (relative to the working directory) for each automated
                         case's ID and show the test method around it in the case. An ID only in a
                         comment is a mention, not a test. Repeatable.
  --results <dir|glob>   Read JUnit-style XML reports (Gradle, Maven, Kotest) and show how each case's
                         test last ran, found by the case ID in the test's name. Repeatable.
  --assertion <regex>    Also count calls whose name matches as checks ('has[A-Z]\\w*', 'exactly'), so helpers made
                         of them are shown and their lines are marked. Whole-word match; repeatable.
  --snippet-lines <n>    Lines of a test's code to show (default 200). A longer test keeps its start, and the
                         case says how many lines were left out.
  --row-lines <n>        Lines of a data row to show beside its test (default 16). A longer row keeps
                         its opening lines and the lines around the case ID, with "…" for what is left out.
  --layers-scope <all|declared>
                         Check all suites (default), or only suites with metadata.layers.
  --layers <file>        Declare project layers in a YAML mapping; suite declarations override fields.
  --strict               With --out: write the file, then exit with status 1 if anything was warned
                         about (a suite that failed to load, automation that disagrees with the test
                         code, a semi case without automation_note, a missing guide, ...), for CI
  --print-locale [code]  Print a locale file with every UI string in English, to translate

Examples:
  bun run src/cli.ts
  bun run src/cli.ts ./tests
  bun run src/cli.ts ./tests --out test-cases.html
  bun run src/cli.ts ./tests --exclude "**/_template/**"
  bun run src/cli.ts ./tests --tests ../app/src/test --out test-cases.html --strict
  bun run src/cli.ts ./tests --tests ../app/src/test --results ../app/build/test-results --out test-cases.html
`);
      process.exit(0);
    } else {
      rootDir = resolve(argv[i]);
    }
  }

  if (strict && !outFile) {
    console.error("Error: --strict needs --out (the server keeps running whatever it warns about)");
    process.exit(1);
  }

  return { rootDir, port, outFile, exclude, localeFiles, autolinks, tests, results, rowLines, snippetLines, assertionNames, strict, layersFile, layersScope };
}

async function loadLocales(files: string[]): Promise<LocaleDefinition[]> {
  const locales: LocaleDefinition[] = [];
  for (const file of files) {
    const { locale, unknownKeys } = await loadLocaleFile(file);
    if (unknownKeys.length > 0) warn(`${file}: ignoring unknown keys: ${unknownKeys.join(", ")}`);
    locales.push(locale);
  }
  return locales;
}

interface RenderConfig {
  rootDir: string;
  exclude: string[];
  locales: LocaleDefinition[];
  autolinks: AutolinkRule[];
  tests: string[];
  results: string[];
  rowLines?: number;
  snippetLines?: number;
  assertionNames: string[];
  layersFile?: string;
  layersScope: LayersScope;
}

/** Test code is searched afresh on every render, so a saved test file shows up on the next reload */
async function render(config: RenderConfig, liveReload: boolean): Promise<{ html: string }> {
  for (const bad of setAssertionNames(config.assertionNames)) warn(`--assertion: not a valid regular expression, ignored: ${bad}`);
  const suites = await loadAllTestSuites(config.rootDir, config.exclude, config.layersFile ? loadLayers(config.layersFile) : undefined, config.layersScope);
  const ids = suites.flatMap((suite) => suite.testCases.map((tc) => tc._tcId ?? "")).filter(Boolean);
  const sources = config.tests.length > 0 ? await buildSourceIndex(config.tests, ids, { rowLines: config.rowLines, snippetLines: config.snippetLines }) : undefined;
  const results = config.results.length > 0 ? await buildResultIndex(config.results, ids) : undefined;
  const html = await generateHtml(suites, { liveReload, locales: config.locales, autolinks: config.autolinks, sources, results, assertionNames: config.assertionNames });
  return { html };
}

/** The file is written even when strict fails, since it shows the cases the warnings are about */
async function generateStatic(config: RenderConfig, outFile: string, strict: boolean) {
  const { html } = await render(config, false);
  await Bun.write(outFile, html);
  console.log(`Generated: ${outFile}`);
  const warnings = warningCount();
  if (strict && warnings > 0) {
    console.error(`Error: ${warnings} warning(s) with --strict`);
    process.exit(1);
  }
}

function serve(config: RenderConfig, port: number) {
  const { rootDir, exclude } = config;
  const sockets = new Set<import("bun").ServerWebSocket<unknown>>();

  const notify = () => {
    for (const ws of sockets) ws.send("reload");
  };

  const server = Bun.serve({
    port,
    async fetch(req, server) {
      const url = new URL(req.url);

      if (url.pathname === "/ws") {
        if (server.upgrade(req)) {
          return undefined as unknown as Response;
        }
        return new Response("WebSocket upgrade failed", { status: 400 });
      }

      if (url.pathname === "/" || url.pathname === "/index.html") {
        try {
          const { html } = await render(config, true);
          return new Response(html, {
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          return new Response(`<pre>Failed to load: \n${message}</pre>`, {
            status: 500,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        }
      }

      return new Response("Not Found", { status: 404 });
    },
    websocket: {
      open(ws) {
        sockets.add(ws);
      },
      close(ws) {
        sockets.delete(ws);
      },
      message() {
        // Client messages are not used.
      },
    },
  });

  console.log(`test-sheet serving: ${rootDir}`);
  if (exclude.length > 0) {
    console.log(`  excluding: ${exclude.join(", ")}`);
  }
  console.log(`  http://localhost:${server.port}`);

  // Recursively watch the root directory and notify the browser to reload on any change.
  // Watching the whole directory tree (rather than individual files) means new
  // testcases.yaml files and guide changes are picked up automatically.
  try {
    watch(rootDir, { recursive: true }, notify);
  } catch (err) {
    console.error(`Warning: could not watch directory: ${rootDir}`, err);
  }
  // The test code lies outside the scan root, so its directories are watched on their own
  for (const dir of [...testRoots(config.tests), ...testRoots(config.results)]) {
    try {
      watch(dir, { recursive: true }, notify);
    } catch (err) {
      console.error(`Warning: could not watch directory: ${dir}`, err);
    }
  }

  if (config.layersFile) {
    try {
      watch(dirname(config.layersFile), (_event, filename) => {
        if (!filename || resolve(dirname(config.layersFile!), String(filename)) === config.layersFile) notify();
      });
    } catch (err) {
      console.error(`Warning: could not watch layers file: ${config.layersFile}`, err);
    }
  }

  const open = process.platform === "darwin" ? "open" : process.platform === "win32" ? "start" : "xdg-open";
  Bun.spawn([open, `http://localhost:${server.port}`], { stdout: "ignore", stderr: "ignore" });
}

async function main() {
  const { rootDir, port, outFile, exclude, localeFiles, autolinks, tests, results, rowLines, snippetLines, assertionNames, strict, layersFile, layersScope } = parseArgs(process.argv.slice(2));
  const config: RenderConfig = { rootDir, exclude, locales: await loadLocales(localeFiles), autolinks, tests, results, rowLines, snippetLines, assertionNames, layersFile, layersScope };

  if (outFile) {
    await generateStatic(config, outFile, strict);
    return;
  }

  serve(config, port);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
