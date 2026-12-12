// Reads JUnit-style XML reports (what Gradle, Maven and Kotest write) and says how a case's test last ran.

import { existsSync, readFileSync, statSync } from "fs";
import { resolve } from "path";

export interface RunResult {
  status: "passed" | "failed" | "skipped";
  /** How many test results carried the case's ID, and how many of them failed or were skipped */
  tests: number;
  failed: number;
  skipped: number;
  /** When the report was written: the suite's own timestamp, else the file's modification time */
  ran: string;
  /** The first failure's message, cut short */
  message?: string;
}

export interface ResultIndex {
  resultFor(id: string): RunResult | undefined;
}

const MAX_MESSAGE = 300;

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(parseInt(code, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function attributes(tag: string): Record<string, string> {
  return Object.fromEntries([...tag.matchAll(/([\w:.-]+)\s*=\s*"([^"]*)"/g)].map((found) => [found[1], decodeEntities(found[2])]));
}

interface Outcome {
  state: "passed" | "failed" | "skipped";
  ran: string;
  message?: string;
}

/** Each test result in one report, with the time its suite says it ran */
function outcomesIn(xml: string, modified: string): { name: string; outcome: Outcome }[] {
  const found: { name: string; outcome: Outcome }[] = [];
  let ran = modified;
  for (const piece of xml.matchAll(/<testsuite\b[^>]*>|<testcase\b[^>]*?(?:\/>|>[\s\S]*?<\/testcase>)/g)) {
    const text = piece[0];
    if (text.startsWith("<testsuite")) {
      const stamp = attributes(text).timestamp;
      const parsed = stamp ? new Date(stamp) : undefined;
      ran = parsed && !Number.isNaN(parsed.getTime()) ? parsed.toISOString() : modified;
      continue;
    }
    const name = attributes(text).name;
    if (name === undefined) continue;
    const failure = text.match(/<(?:failure|error)\b([^>]*)>?/);
    if (failure) {
      const message = attributes(failure[0]).message?.trim();
      found.push({ name, outcome: { state: "failed", ran, ...(message ? { message: message.slice(0, MAX_MESSAGE) } : {}) } });
    } else found.push({ name, outcome: { state: /<skipped\b/.test(text) ? "skipped" : "passed", ran } });
  }
  return found;
}

/** XML files named by a directory (all of them below it) or a glob, relative to the working directory */
async function reportFiles(patterns: string[]): Promise<string[]> {
  const files: string[] = [];
  for (const pattern of patterns) {
    const isDirectory = existsSync(pattern) && statSync(pattern).isDirectory();
    const glob = new Bun.Glob(isDirectory ? "**/*.xml" : pattern);
    for await (const path of glob.scan({ cwd: isDirectory ? pattern : process.cwd(), absolute: true })) files.push(resolve(path));
  }
  return [...new Set(files)].sort();
}

/**
 * A case's result is read from the test results whose name carries its ID, as test code is searched for it.
 * A case with several (one per row of data) is failed if any of them failed, skipped if all were skipped.
 */
export async function buildResultIndex(patterns: string[], ids: string[]): Promise<ResultIndex> {
  const byId = new Map<string, Outcome[]>();
  if (ids.length > 0) {
    const alternatives = [...ids].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
    const pattern = new RegExp(`(?<![\\w-])(${alternatives})(?![\\w-])`, "g");
    for (const file of await reportFiles(patterns)) {
      const xml = readFileSync(file, "utf8");
      if (!xml.includes("<testsuite")) continue;
      const modified = statSync(file).mtime.toISOString();
      for (const { name, outcome } of outcomesIn(xml, modified)) {
        for (const id of new Set([...name.matchAll(pattern)].map((found) => found[1]))) byId.set(id, [...(byId.get(id) ?? []), outcome]);
      }
    }
  }
  return {
    resultFor(id) {
      const outcomes = byId.get(id);
      if (!outcomes) return undefined;
      const failed = outcomes.filter((outcome) => outcome.state === "failed");
      const skipped = outcomes.filter((outcome) => outcome.state === "skipped");
      return {
        status: failed.length > 0 ? "failed" : skipped.length === outcomes.length ? "skipped" : "passed",
        tests: outcomes.length,
        failed: failed.length,
        skipped: skipped.length,
        ran: outcomes.map((outcome) => outcome.ran).sort().at(-1)!,
        ...(failed[0]?.message ? { message: failed[0].message } : {}),
      };
    },
  };
}
