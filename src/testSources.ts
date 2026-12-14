// Finds the automated test code behind a test case: the files named by `--tests` are searched for the
// case's ID, and the test method around each hit is cut out so the page can show it. An ID that is only
// in a comment is a mention, not a test: code names cases it leaves to someone else, or a rule it shares.

import { assertionLines } from "./assertions";
import { readFileSync, statSync } from "fs";
import { isAbsolute, posix, relative, resolve } from "path";

export interface SourceSnippet {
  /** Path as shown to the reader: relative to the directory `--tests` named, so a deep checkout does not put its own location in front */
  file: string;
  /**
   * `file` under the directory as `--tests` wrote it, for a tooltip saying which file it is. Never absolute
   * (an absolute `--tests` adds nothing to `file`): the page is handed around, and an absolute path would
   * show the user's home and differ from machine to machine.
   */
  path: string;
  startLine: number;
  endLine: number;
  code: string;
  /** The method was longer than the snippet limit, so only its start is kept */
  truncated: boolean;
  /** How many lines after the last one kept were left out; present with `truncated` */
  omittedLines?: number;
  containers?: SourceContainer[];
  /** What the test checks, as its own name says it (its @DisplayName or Kotest name, without the case ID); absent when the name cannot be read */
  title?: string;
  /**
   * The row(s) of data this case is made from, in the same file, when the code shown is a test that runs
   * over data. The code is then only the test; the row is for the viewer to open and mark in its table,
   * and its text is kept so the values the test runs with can be read without opening anything.
   */
  rows?: DataRow[];
  /**
   * Setup that runs before the test and is written in this file, directly inside the class or container the
   * test sits in (`@BeforeEach`, Kotest's `beforeTest { }`), outermost first. Setup inherited from a parent
   * class, an extension or a listener elsewhere is not here, so an empty list does not mean there is none.
   */
  setup?: SetupBlock[];
  /** Helpers the body calls that hold a check, so a reader knows the check is not in the body itself; see `SourceIndex.helpersOf` */
  helpers?: SourceHelper[];
}

export interface SourceHelper {
  name: string;
  /** `--tests`-relative path and 1-based first line of the declaration */
  path: string;
  startLine: number;
  code: string;
  truncated: boolean;
}

export interface SetupBlock {
  startLine: number;
  endLine: number;
  code: string;
  /** Only the start of a longer block is kept */
  truncated: boolean;
}

export interface DataRow {
  startLine: number;
  endLine: number;
  code: string;
  /** Lines of the row were left out of `code`, each gap shown as a line holding only "…" */
  truncated?: boolean;
  /**
   * What each argument of the row's constructor call is, by the name its parameter has in the type's declaration,
   * so a reader can tell which value `case.password` reads. Absent unless the type is declared in the code that
   * was read and every argument could be named.
   */
  /** The name the test body gives the row (`case` in `{ case -> … }`, `it` when it names none), to find where the body reads it */
  bodyParameter?: string;
  arguments?: {
    name: string;
    value: string;
    /** Where the value starts in `code`, for a label drawn in front of it; absent when it is not in the lines kept */
    at?: number;
    /** The row already writes the name (`id = "…"`), so no label is drawn */
    written?: boolean;
  }[];
}

/** What a test sits inside, outermost first: a named container, or a call that makes one container per element of some data */
export type SourceContainer =
  | { name: string }
  | {
      /** The call as written, which is all there is to show when nothing below could be worked out */
      call: string;
      /** The variable the call goes over (`PLANS`) */
      each?: string;
      /** How an element is named, when that is a reference such as `Plan::name`; a lambda is not shown */
      by?: string;
      /** Those names, when every element is a constructor call that writes the name as a string literal */
      names?: string[];
    };

interface SourceFile {
  path: string;
  /** The directory the pattern that found the file starts from */
  base: string;
  /** That directory as the pattern wrote it, or "" when it was absolute */
  shownBase: string;
  text: string;
}

export interface SourceIndex {
  snippetsFor(id: string): SourceSnippet[];
  /**
   * The functions a snippet's body calls, written without a receiver, whose declaration is the only one of its
   * name in the code read and whose body holds a line that states a check. A call with a receiver
   * (`page.assertLoggedIn()`) is left out: its name alone does not say which declaration is meant.
   */
  helpersOf(snippet: SourceSnippet): SourceHelper[];
  /**
   * Whether a test of this name is in the code that was read: `method`, `Class.method` or `Class#method`
   * (the class is then in the same file), or a Kotest name with spaces as written. Names, not resolution:
   * a renamed test is noticed, a same-named method somewhere else is not told apart.
   */
  hasTest(name: string): boolean;
  /** Where a comment names the case; these hits are never taken for its test */
  mentionsOf(id: string): SourceMention[];
  /**
   * What the page needs to let a reader follow names out of the given files (by the `path` a snippet
   * carries): those files, every file that declares a name they use, and so on, with where each name is
   * declared. Files nothing links to are left out, so the page does not grow with the whole test tree.
   */
  reachable(paths: string[]): { files: Record<string, string>; symbols: Record<string, SourceSymbol[]> };
}

/** A comment that names a case, as `file:line` for the reader and the `--tests` path for a tooltip */
export interface SourceMention {
  file: string;
  path: string;
  line: number;
}

/** Where a name is declared: the lines (1-based, inclusive) to show, from its annotations or comment to the end of its body */
export interface SourceSymbol {
  path: string;
  start: number;
  end: number;
  /** The line the name itself is on, so the declaration is not linked to itself */
  line: number;
}

const MAX_FILE_BYTES = 1_000_000;
export const DEFAULT_SNIPPET_LINES = 200;
const MAX_SNIPPET_LINES = DEFAULT_SNIPPET_LINES;
/** Lines kept around a hit that no method could be found for (a language without braces, data in another file from its loop) */
const WINDOW_LINES = 12;
/** How far below an ID its method's opening brace may sit (annotations, a long signature) */
const HEADER_LOOKAHEAD_LINES = 8;
const IGNORED_DIRECTORIES = ["node_modules", ".git", "build", "dist", "target", "out"];

const GLOB_CHARS = /[*?[\]{}!]/;

/** The directory a pattern starts from and the glob below it; a plain directory means everything under it */
function splitPattern(pattern: string): { base: string; written: string; glob: string } {
  const at = (written: string, glob: string) => ({ base: resolve(written), written, glob });
  try {
    if (!GLOB_CHARS.test(pattern) && statSync(resolve(pattern)).isDirectory()) return at(pattern.replace(/\/+$/, "") || "/", "**/*");
  } catch {
    // Not on disk: treated as a glob below, which then matches nothing
  }
  const segments = pattern.split("/");
  const firstGlob = segments.findIndex((segment) => GLOB_CHARS.test(segment));
  if (firstGlob === -1) return at(segments.slice(0, -1).join("/") || ".", segments[segments.length - 1]);
  return at(segments.slice(0, firstGlob).join("/") || ".", segments.slice(firstGlob).join("/"));
}

/** The directories the patterns start from, for watching them */
export const testRoots = (patterns: string[]): string[] => [...new Set(patterns.map((pattern) => splitPattern(pattern).base))];

async function readSourceFiles(patterns: string[]): Promise<{ files: SourceFile[] }> {
  const files = new Map<string, SourceFile>();
  for (const pattern of patterns) {
    const { base, written, glob } = splitPattern(pattern);
    const shownBase = isAbsolute(written) ? "" : written;
    for await (const path of new Bun.Glob(glob).scan({ cwd: base, absolute: true, onlyFiles: true })) {
      if (files.has(path)) continue;
      if (path.split("/").some((segment) => IGNORED_DIRECTORIES.includes(segment))) continue;
      try {
        if (statSync(path).size > MAX_FILE_BYTES) continue;
        const text = readFileSync(path, "utf8");
        // A NUL byte means a binary file, which has no method to show
        if (text.includes("\u0000")) continue;
        files.set(path, { path, base, shownBase, text });
      } catch {
        // Unreadable files are as good as absent
      }
    }
  }
  return { files: [...files.values()] };
}

interface BracketPair {
  open: number;
  close: number;
  /** `{` for a block, `(` or `[` for an argument list, an annotation's arguments or a literal */
  kind: "{" | "(" | "[";
}

const CLOSERS: Record<string, BracketPair["kind"]> = { "}": "{", ")": "(", "]": "[" };

interface Span {
  start: number;
  end: number;
}

/**
 * Every bracket pair outside strings and comments, and where the comments are. Strings are skipped whole,
 * so a Kotlin template such as "${x}" does not count; a nested quote inside a template is rare enough not
 * to be worth parsing. Only line and block comments in the C style count: `#` is an attribute in Rust (`#[test]`).
 */
function scanBrackets(text: string): { pairs: BracketPair[]; comments: Span[] } {
  const pairs: BracketPair[] = [];
  const comments: Span[] = [];
  const stack: { at: number; kind: BracketPair["kind"] }[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === "/" && next === "/") {
      const end = text.indexOf("\n", i);
      const stop = end === -1 ? text.length : end;
      comments.push({ start: i, end: stop });
      i = stop;
    } else if (ch === "/" && next === "*") {
      const end = text.indexOf("*/", i + 2);
      const stop = end === -1 ? text.length : end + 2;
      comments.push({ start: i, end: stop });
      i = stop;
    } else if (ch === '"' && text.startsWith('"""', i)) {
      const end = text.indexOf('"""', i + 3);
      i = end === -1 ? text.length : end + 3;
    } else if (ch === '"' || ch === "`") {
      // A backtick name (Kotlin) ends on its line; a double-quoted string may not span lines either
      let j = i + 1;
      while (j < text.length && text[j] !== ch && !(ch === '"' && text[j] === "\n")) j += text[j] === "\\" ? 2 : 1;
      i = j + 1;
    } else if (ch === "'") {
      // A character literal is short; anything longer is an apostrophe (a lifetime, a comment word), not a string.
      // A single-quoted string that holds a comment opener (`'/api/*'`, a URL) is skipped whole all the same,
      // or the "comment" would swallow the tests below it and turn their IDs into mentions.
      const close = text.indexOf("'", i + 1);
      const quoted = close === -1 ? "" : text.slice(i, close);
      i = close !== -1 && !quoted.includes("\n") && (close - i <= 4 || /\/[/*]/.test(quoted)) ? close + 1 : i + 1;
    } else if (ch === "{" || ch === "(" || ch === "[") {
      stack.push({ at: i, kind: ch });
      i++;
    } else if (ch in CLOSERS) {
      // A stray closer of the wrong kind is ignored rather than allowed to unbalance everything after it
      if (stack.length > 0 && stack[stack.length - 1].kind === CLOSERS[ch]) {
        const { at, kind } = stack.pop()!;
        pairs.push({ open: at, close: i, kind });
      }
      i++;
    } else {
      i++;
    }
  }
  return { pairs: pairs.sort((a, b) => a.open - b.open), comments };
}

interface FileShape {
  /** In order of position, none overlapping */
  comments: Span[];
  lines: string[];
  starts: number[];
  braces: BracketPair[];
  /** Pairs of every kind, innermost last for any position */
  all: BracketPair[];
}

const contains = (pair: BracketPair, position: number): boolean => pair.open < position && position < pair.close;

function inComment(shape: FileShape, position: number): boolean {
  let low = 0;
  let high = shape.comments.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const span = shape.comments[mid];
    if (position < span.start) high = mid - 1;
    else if (position >= span.end) low = mid + 1;
    else return true;
  }
  return false;
}
const braceDepthAt = (shape: FileShape, position: number): number => shape.braces.filter((pair) => contains(pair, position)).length;
const argDepthAt = (shape: FileShape, position: number): number => shape.all.filter((pair) => pair.kind !== "{" && contains(pair, position)).length;

/** Line numbers (0-based) of every line start, for turning an offset into a line */
function lineStarts(text: string): number[] {
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  return starts;
}

function lineOf(starts: number[], offset: number): number {
  let low = 0;
  let high = starts.length - 1;
  while (low < high) {
    const mid = (low + high + 1) >> 1;
    if (starts[mid] <= offset) low = mid;
    else high = mid - 1;
  }
  return low;
}

/** `@Test` (Java, Kotlin), `[Fact]` (C#) */
const isAnnotation = (line: string): boolean => /^\s*(@|\[\w)/.test(line);
const isAnnotationOrComment = (line: string): boolean => isAnnotation(line) || /^\s*(\/\/|\/\*|\*)/.test(line);

interface LineRange {
  start: number;
  end: number;
}

/** Extends a range up over the annotations and comments that introduce it */
function withLeadIn(lines: string[], range: LineRange): LineRange {
  let start = range.start;
  while (start > 0 && isAnnotationOrComment(lines[start - 1])) start--;
  return { start, end: range.end };
}

/**
 * The body a header at `offset` introduces: the first block that opens below it, within a few lines, at
 * the same depth. A block inside an argument list (a `FunSpec({ … })` lambda, an annotation's `{ … }`
 * array) belongs to that call rather than to the header, so it does not count.
 */
function bodyBelow(shape: FileShape, offset: number): BracketPair | undefined {
  const { lines, starts } = shape;
  const hitLine = lineOf(starts, offset);
  const depth = braceDepthAt(shape, offset);
  const argDepth = argDepthAt(shape, offset);
  const lastLookaheadLine = Math.min(lines.length - 1, hitLine + HEADER_LOOKAHEAD_LINES);
  return shape.braces.find((pair) => {
    if (pair.open < offset || lineOf(starts, pair.open) > lastLookaheadLine) return false;
    if (braceDepthAt(shape, pair.open) !== depth || argDepthAt(shape, pair.open) !== argDepth) return false;
    // A statement ending before the brace means the ID belongs to something that has no body here
    return !/;\s*$/m.test(lines.slice(hitLine, lineOf(starts, pair.open)).join("\n"));
  });
}

/**
 * The outermost argument list or literal the ID sits in, when it is data (`listOf(Case("ID", …))`,
 * `withData(…)`, `@CsvSource({ "ID, …" })`) rather than the name of a test. An annotation's `{ }` array
 * is looked through; any other block is code, and the search stops there.
 */
function enclosingData(shape: FileShape, offset: number): BracketPair | undefined {
  const enclosing = shape.all.filter((pair) => contains(pair, offset)).reverse();
  let outer: BracketPair | undefined;
  for (const pair of enclosing) {
    if (pair.kind !== "{") outer = pair;
    else if (!isAnnotation(shape.lines[lineOf(shape.starts, pair.open)])) break;
  }
  return outer;
}

/** `name` in `val name = listOf(`, `private static final List<Case> name = List.of(`, `name = [` */
function declaredName(lineBefore: string): string | undefined {
  return lineBefore.match(/(\w+)\s*(?::[^=]*)?=\s*[\w.<>]*\s*$/)?.[1];
}

/** The blocks in the file that lines naming `name` open: `name.forEach {`, `for (c in name) {`, `withData(name) {` */
function loopsOver(shape: FileShape, text: string, name: string, declaration: BracketPair): BracketPair[] {
  const blocks = new Map<number, BracketPair>();
  const declarationLine = lineOf(shape.starts, declaration.open);
  for (const match of text.matchAll(new RegExp(`(?<![\\w.])${escapeRegExp(name)}(?!\\w)`, "g"))) {
    const at = match.index!;
    const line = lineOf(shape.starts, at);
    if (line === declarationLine || contains(declaration, at)) continue;
    // `val byId = CASES.associateBy { … }` derives more data rather than running the cases
    // An assignment inside call arguments (ts = ROWS) names an argument, not derived data.
    if (declaredName(text.slice(shape.starts[line], at)) && argDepthAt(shape, at) === argDepthAt(shape, shape.starts[line])) continue;
    // Inline lambdas in filter/sortedBy belong to the loop expression, not its body.
    const block = shape.braces.filter((pair) => pair.open > at && lineOf(shape.starts, pair.open) === line && lineOf(shape.starts, pair.close) > line).at(-1);
    if (!block || IGNORED_LINE.test(shape.lines[line])) continue;
    blocks.set(block.open, block);
  }
  const all = [...blocks.values()];
  // A check that walks the same table (every ID is unique, the cells match the spec) is not what runs a row. Which
  // block is arbitrary code, so the rule only narrows when some block is plainly a test registration.
  const registering = all.filter((pair) => REGISTERS_TESTS.test(shape.lines[lineOf(shape.starts, pair.open)].slice(0, pair.open - shape.starts[lineOf(shape.starts, pair.open)])));
  return registering.length > 0 ? registering : all;
}

/** A line that opts out of being read as a consumer of the data it names */
const IGNORED_LINE = /test-sheet:\s*ignore\b/;
/** A call that registers tests over data: `withData(…)`, `withTests<T>(…)`, `forAll(…)`, `test("…")`, `dynamicTest(…)` */
const REGISTERS_TESTS = /\b(?:with[A-Z]\w*|forAll\w*|dynamic(?:Test|Container)|parameterized\w*|x?test|it|should|context|describe)\s*[(<]/;

/** Calls and annotations that name a test; an ID in their argument is the test's own name, not a row of data */
const TEST_CALLS = /\b(?:x?test|it|should|then|context|describe|given|when|and|feature|scenario|expect)\s*$/;
const DATA_ANNOTATIONS = /^\s*@(?:\w+\.)*(?:CsvSource|CsvFileSource|ValueSource|MethodSource|ArgumentsSource|EnumSource|FieldSource)\b/;

/** One snippet to show: the test, and for a test over data the row the case is made from */
interface SnippetPlan {
  body: LineRange;
  row?: LineRange;
  /** The line the case ID is on, so a row cut for length can keep the part that holds it */
  hit?: number;
  /** The lambda that is the test body, whose call says how each row is named */
  lambda?: BracketPair;
  /** The row's constructor call, for reading what its columns hold */
  element?: BracketPair;
}

/**
 * What to show for an ID at `offset`. An ID in what introduces a test (an annotation, its name, a test-name
 * string) gets that test's body. An ID in data gets the test the data feeds, with the row it is in kept
 * apart: the block right after the call (`withData(…) { }`, an annotated method), or, for data held in a
 * variable, each block that loops over it in the same file. Anything else gets a window around the hit.
 */
function snippetRanges(shape: FileShape, text: string, offset: number): SnippetPlan[] {
  const { lines, starts } = shape;
  const hitLine = lineOf(starts, offset);
  const window: SnippetPlan[] = [{ body: { start: Math.max(0, hitLine - WINDOW_LINES), end: Math.min(lines.length - 1, hitLine + WINDOW_LINES) } }];

  const data = enclosingData(shape, offset);
  if (!data) {
    const body = bodyBelow(shape, offset);
    return body ? [{ body: withLeadIn(lines, { start: hitLine, end: lineOf(starts, body.close) }) }] : window;
  }

  const dataStart = lineOf(starts, data.open);
  const dataEnd = lineOf(starts, data.close);
  // The row is the outermost call inside the data that holds the ID, so a long list is not shown whole
  const element = shape.all.find((pair) => pair.kind === "(" && contains(pair, offset) && contains(data, pair.open) && !shape.all.some((outer) => contains(outer, pair.open) && contains(data, outer.open)));
  const row = element ? { start: lineOf(starts, element.open), end: lineOf(starts, element.close) } : { start: hitLine, end: hitLine };

  // A block right after the closing parenthesis is the call's trailing lambda: the test the data feeds
  const trailing = shape.braces.find((pair) => pair.open > data.close);
  const hasTrailing = !!trailing && /^[ \t]*\n?[ \t]*$/.test(text.slice(data.close + 1, trailing.open));
  const before = text.slice(starts[dataStart], data.open);
  // `test(` may sit on the line above, or the string stand alone: a parenthesis that opens on a string is a name, not rows
  const namedAbove = before.trim() === "" && (TEST_CALLS.test(lines[dataStart - 1] ?? "") || text.slice(data.open + 1).trimStart().startsWith('"'));
  const named = TEST_CALLS.test(before) || namedAbove;
  if (hasTrailing && named) return [{ body: withLeadIn(lines, { start: dataStart, end: lineOf(starts, trailing!.close) }) }];
  if (hasTrailing) return [{ body: { start: lineOf(starts, data.close), end: lineOf(starts, trailing!.close) }, row, hit: hitLine, lambda: trailing, element }];

  if (isAnnotation(lines[dataStart])) {
    const body = bodyBelow(shape, data.close + 1);
    if (!body) return window;
    // @DisplayName("ID …") names the test; only the annotations that feed it values are data
    if (!DATA_ANNOTATIONS.test(lines[dataStart])) return [{ body: withLeadIn(lines, { start: dataStart, end: lineOf(starts, body.close) }) }];
    return [{ body: { start: dataEnd + 1, end: lineOf(starts, body.close) }, row, hit: hitLine, element }];
  }

  const name = declaredName(text.slice(starts[dataStart], data.open));
  if (!name) {
    // A call nobody keeps is the test itself: `it("ID", () => { })`, `t.Run("ID", func…{ })`, `test("ID").config(…) { }`
    const inside = bodyBelow(shape, offset);
    if (inside) return [{ body: withLeadIn(lines, { start: hitLine, end: lineOf(starts, inside.close) }) }];
    const after = bodyBelow(shape, data.close + 1);
    return after ? [{ body: { start: dataEnd, end: lineOf(starts, after.close) }, row, hit: hitLine, lambda: after, element }] : window;
  }
  const loops = loopsOver(shape, text, name, data);
  if (loops.length === 0) return window;
  // The predicates are arbitrary code, so every consumer is shown rather than guessing which runs a row.
  return loops.map((loop) => ({ body: withLeadIn(lines, { start: lineOf(starts, loop.open), end: lineOf(starts, loop.close) }), row, hit: hitLine, lambda: loop, element }));
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function fileShape(text: string): FileShape {
  const { pairs: all, comments } = scanBrackets(text);
  return { comments, lines: text.split("\n"), starts: lineStarts(text), all, braces: all.filter((pair) => pair.kind === "{") };
}

function shapeOf(file: SourceFile, shapes: Map<SourceFile, FileShape>): FileShape {
  let shape = shapes.get(file);
  if (!shape) {
    shape = fileShape(file.text);
    shapes.set(file, shape);
  }
  return shape;
}

interface TypeDeclaration {
  file: SourceFile;
  shape: FileShape;
  line: number;
  parameters: BracketPair;
}

/** The `class` or `record` header that declares a row type, in this file first and then the others */
function typeDeclaration(typeName: string, file: SourceFile, files: SourceFile[], shapes: Map<SourceFile, FileShape>): TypeDeclaration | undefined {
  for (const candidate of [file, ...files.filter((other) => other !== file)]) {
    const shape = shapeOf(candidate, shapes);
    const pattern = new RegExp(`\\b(?:class|record)\\s+${escapeRegExp(typeName)}\\s*(?:<[^>]+>\\s*)?\\(`, "g");
    for (const match of candidate.text.matchAll(pattern)) {
      const open = match.index! + match[0].length - 1;
      const parameters = shape.all.find((pair) => pair.open === open && pair.kind === "(");
      if (!parameters) continue;
      const line = lineOf(shape.starts, match.index!);
      const header = shape.lines[line].slice(0, match.index! - shape.starts[line]);
      if (!/^\s*(?:(?:private|public|protected|internal|data|static|final|sealed|open|abstract)\s+)*$/.test(header)) continue;
      return { file: candidate, shape, line, parameters };
    }
  }
  return undefined;
}

interface DataDeclaration {
  name: string;
  file: SourceFile;
  shape: FileShape;
  /** The `listOf(…)` / `[…]` the variable is set to */
  literal: BracketPair;
}

/** Where a variable is declared as a list or array literal, in this file first and then the others */
function dataDeclaration(name: string, file: SourceFile, files: SourceFile[], shapes: Map<SourceFile, FileShape>): DataDeclaration | undefined {
  for (const candidate of [file, ...files.filter((other) => other !== file)]) {
    const shape = shapeOf(candidate, shapes);
    const literal = shape.all
      .filter((pair) => pair.kind !== "{" && declaredName(candidate.text.slice(shape.starts[lineOf(shape.starts, pair.open)], pair.open)) === name)
      .sort((a, b) => a.open - b.open)[0];
    if (literal) return { name, file: candidate, shape, literal };
  }
  return undefined;
}

/** Splits at the commas that are not inside brackets or a string, keeping where each part starts in `text` */
function splitArgumentSpans(text: string): { text: string; start: number }[] {
  const parts: { text: string; start: number }[] = [];
  let depth = 0;
  let quote = "";
  let from = 0;
  const push = (end: number) => {
    const part = text.slice(from, end);
    const lead = part.length - part.trimStart().length;
    if (part.trim()) parts.push({ text: part.trim(), start: from + lead });
  };
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      if (char === "\\") i++;
      else if (char === quote) quote = "";
      continue;
    }
    if (char === '"' || char === "'") quote = char;
    else if ("([{".includes(char)) depth++;
    else if (")]}".includes(char)) depth--;
    if (char === "," && depth === 0) {
      push(i);
      from = i + 1;
    }
  }
  push(text.length);
  return parts;
}

const splitArguments = (text: string): string[] => splitArgumentSpans(text).map((part) => part.text);

const MAX_SHOWN_NAMES = 6;
const withoutComments = (text: string): string => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");

const isNamedArgument = (arg: string): boolean => /^\w+\s*=(?!=)/.test(arg);

/**
 * What an element (`Plan("無料プラン", 1)`) holds for a property of its type (`name`), when it is written there
 * as a string or number literal: by name (`name = "…"`) or by position in the type's constructor.
 */
function propertyValue(file: SourceFile, element: BracketPair, parameters: (string | undefined)[], property: string): string | undefined {
  const index = parameters.indexOf(property);
  if (index < 0) return undefined;
  const given = splitArguments(withoutComments(file.text.slice(element.open + 1, element.close)));
  const value = given.find((arg) => new RegExp(`^${escapeRegExp(property)}\\s*=(?!=)`).test(arg))?.replace(/^\w+\s*=\s*/, "") ?? given.filter((arg) => !isNamedArgument(arg))[index];
  return value?.match(/^"((?:[^"\\$]|\\.)*)"$/)?.[1] ?? value?.match(/^-?\d+(?:\.\d+)?$/)?.[0];
}

/** The constructor's parameter names, in order */
function constructorParameters(type: TypeDeclaration): (string | undefined)[] {
  return splitArguments(withoutComments(type.file.text.slice(type.parameters.open + 1, type.parameters.close))).map((parameter) => parameter.match(/(\w+)\s*:/)?.[1]);
}

/**
 * The names the elements of `declaration` give to their containers, when each element is a constructor
 * call of `typeName` and the property that names it (`Plan::name`) is a string literal there. All or
 * nothing: a list with one unreadable name would mislead more than no list.
 */
function elementNames(declaration: DataDeclaration, typeName: string, property: string, files: SourceFile[], shapes: Map<SourceFile, FileShape>): string[] | undefined {
  const type = typeDeclaration(typeName, declaration.file, files, shapes);
  if (!type) return undefined;
  const parameters = constructorParameters(type);
  const { file, shape, literal } = declaration;
  const elements = shape.all.filter(
    (pair) =>
      pair.kind === "(" &&
      contains(literal, pair.open) &&
      !shape.all.some((outer) => contains(outer, pair.open) && contains(literal, outer.open)) &&
      new RegExp(`\\b${escapeRegExp(typeName)}\\s*$`).test(file.text.slice(shape.starts[lineOf(shape.starts, pair.open)], pair.open))
  );
  if (elements.length === 0 || elements.length > MAX_SHOWN_NAMES) return undefined;
  const names: string[] = [];
  for (const element of elements.sort((a, b) => a.open - b.open)) {
    const value = propertyValue(file, element, parameters, property);
    if (value === undefined || value.includes("\\")) return undefined;
    names.push(value);
  }
  return names;
}

interface DataCall {
  head: string;
  call: string;
  /** The argument that names each element (`Plan::name`, `{ "${it.id}: …" }`), when there is one */
  nameFunction?: string;
  /** The argument that is the data (`PLANS`) */
  data?: string;
}

/** `withContexts<Plan>(Plan::name, PLANS) { plan -> … }` read at its lambda, across lines if need be */
function dataCall(file: SourceFile, shape: FileShape, lambda: BracketPair): DataCall | undefined {
  const before = file.text.slice(0, lambda.open).trimEnd();
  if (!before.endsWith(")")) return undefined;
  const paren = shape.all.find((pair) => pair.kind === "(" && pair.close === before.length - 1);
  const head = paren ? file.text.slice(0, paren.open).match(/\b(withContexts|withData|withTests)(<[^>]*>)?\s*$/) : null;
  if (!paren || !head) return undefined;

  const args = splitArguments(file.text.slice(paren.open + 1, paren.close));
  const named = (...keys: string[]) => args.find((arg) => keys.some((key) => new RegExp(`^${key}\\s*=(?!=)`).test(arg)))?.replace(/^\w+\s*=\s*/, "");
  const positional = args.filter((arg) => !isNamedArgument(arg));
  const namedData = named("ts", "tests", "data");
  return {
    head: head[1],
    call: `${head[1]}${head[2] ?? ""}(${args.join(", ")})`.replace(/\s+/g, " "),
    data: namedData ?? positional.at(-1),
    nameFunction: named("nameFn") ?? (namedData !== undefined || positional.length > 1 ? positional[0] : undefined),
  };
}

/**
 * `withContexts<Plan>(Plan::name, PLANS) { plan -> … }` as what it means: a container per element of
 * PLANS, named by `Plan::name`. What its runtime names are is not known without running it, so those
 * are read from the data only when they are written there.
 */
function dynamicContainer(file: SourceFile, shape: FileShape, lambda: BracketPair, files: SourceFile[], shapes: Map<SourceFile, FileShape>): SourceContainer | undefined {
  const parsed = dataCall(file, shape, lambda);
  if (!parsed) return undefined;
  const { call, data, nameFunction } = parsed;
  const each = data?.match(/^([A-Za-z_]\w*)(?:\s*\.|$)/)?.[1];
  const reference = nameFunction?.match(/^([A-Za-z_]\w*)?::([A-Za-z_]\w*)$/);
  const declaration = each ? dataDeclaration(each, file, files, shapes) : undefined;
  const names = declaration && reference?.[1] ? elementNames(declaration, reference[1], reference[2], files, shapes) : undefined;
  return { call, ...(each ? { each } : {}), ...(reference ? { by: reference[0] } : {}), ...(names ? { names } : {}) };
}

/**
 * What the leaf test made from one row is called, when the call that runs the rows names them in a form
 * that can be read without running it: a property (`Plan::name`, `{ it.title }`) or a string template over
 * properties (`{ "${it.title} for ${it.plan}" }`), whose values are literals in the row. Anything else,
 * such as `::leafName`, a function, has no name here: one is never made up.
 */
function dataTitle(file: SourceFile, shape: FileShape, plan: SnippetPlan, id: string, files: SourceFile[], shapes: Map<SourceFile, FileShape>): string | undefined {
  if (!plan.lambda || !plan.element) return undefined;
  const nameFunction = dataCall(file, shape, plan.lambda)?.nameFunction?.trim();
  const typeName = file.text.slice(shape.starts[lineOf(shape.starts, plan.element.open)], plan.element.open).match(/\b([A-Z]\w*)\s*$/)?.[1];
  const type = typeName ? typeDeclaration(typeName, file, files, shapes) : undefined;
  if (!nameFunction || !typeName || !type) return undefined;
  const parameters = constructorParameters(type);
  const valueOf = (property: string) => propertyValue(file, plan.element!, parameters, property);

  const reference = nameFunction.match(/^([A-Za-z_]\w*)::([A-Za-z_]\w*)$/);
  let named: string | undefined;
  if (reference) {
    named = reference[1] === typeName ? valueOf(reference[2]) : undefined;
  } else {
    const lambda = nameFunction.match(/^\{\s*(?:(\w+)\s*->\s*)?([\s\S]*?)\s*\}$/);
    if (!lambda) return undefined;
    const parameter = lambda[1] ?? "it";
    const body = lambda[2].trim();
    const property = body.match(new RegExp(`^${parameter}\\.(\\w+)$`))?.[1];
    const template = body.match(/^"((?:[^"\\]|\\.)*)"$/)?.[1];
    if (property) named = valueOf(property);
    else if (template !== undefined) {
      let readable = true;
      const filled = template.replace(/\$\{\s*(\w+)\.(\w+)\s*\}|\$\{[^}]*\}|\$\w+/g, (piece, owner: string | undefined, name: string | undefined) => {
        const value = owner === parameter && name ? valueOf(name) : undefined;
        if (value === undefined) readable = false;
        return value ?? piece;
      });
      named = readable ? filled.replace(/\\(.)/g, "$1") : undefined;
    }
  }
  return named === undefined ? undefined : withoutLeadingId(named, id);
}

function snippetsInFile(file: SourceFile, ids: Set<string>, pattern: RegExp, into: Map<string, SourceSnippet[]>, mentions: Map<string, SourceMention[]>, files: SourceFile[], shapes: Map<SourceFile, FileShape>, rowLines: number, snippetLines: number): void {
  let shape: FileShape | null = null;
  const shown = relative(file.base, file.path).replaceAll("\\", "/");
  const mentionedLines = new Set<string>();
  const taken = new Map<string, { range: LineRange; snippet: SourceSnippet }[]>();

  for (const match of file.text.matchAll(pattern)) {
    const id = match[1];
    if (!ids.has(id)) continue;
    if (!shape) {
      shape = shapes.get(file) ?? fileShape(file.text);
      shapes.set(file, shape);
    }
    // Even a comment just above a test is not its name: it may say which other case shares a rule
    if (inComment(shape, match.index!)) {
      const line = lineOf(shape.starts, match.index!) + 1;
      if (!mentionedLines.has(`${id}:${line}`)) {
        mentionedLines.add(`${id}:${line}`);
        mentions.set(id, [...(mentions.get(id) ?? []), { file: shown, path: posix.join(file.shownBase, shown), line }]);
      }
      continue;
    }
    for (const plan of snippetRanges(shape, file.text, match.index!)) {
      const range = plan.body;
      // Two hits in one method (annotation and name) are one snippet, and so are two rows of data feeding one test
      const seen = taken.get(id) ?? [];
      const same = seen.find((other) => range.start >= other.range.start && range.end <= other.range.end);
      if (same) {
        const more = plan.row && rowOf(file, shape, plan, files, shapes, rowLines);
        if (more && !same.snippet.rows?.some((row) => row.startLine === more.startLine && row.endLine === more.endLine)) same.snippet.rows = [...(same.snippet.rows ?? []), more];
        continue;
      }

      const truncated = range.end - range.start + 1 > snippetLines;
      const end = truncated ? range.start + snippetLines - 1 : range.end;
      const enclosing = shape.braces.filter((pair) => contains(pair, shape!.starts[range.start]));
      const setup = enclosing.flatMap((pair) => setupWithin(shape!, pair)).slice(0, MAX_SETUP_BLOCKS);
      const containers = enclosing.flatMap((pair): SourceContainer[] => {
        const line = lineOf(shape!.starts, pair.open);
        const header = shape!.lines[line].slice(0, pair.open - shape!.starts[line]);
        const kotest = header.match(/^\s*"((?:\\.|[^"\\])*)"\s*-\s*$/) ?? header.match(/^\s*(?:context|describe|given|when|and)\s*\(\s*"((?:\\.|[^"\\])*)"\s*\)\s*$/);
        if (kotest) return [{ name: kotest[1] }];
        const dynamic = dynamicContainer(file, shape!, pair, files, shapes);
        if (dynamic) return [dynamic];
        if (!/\bclass\s+\w+/.test(header)) return [];
        const lead = withLeadIn(shape!.lines, { start: line, end: line });
        const annotations = shape!.lines.slice(lead.start, line + 1).join("\n");
        if (!/@Nested\b/.test(annotations)) return [];
        const display = annotations.match(/@DisplayName\s*\(\s*"((?:\\.|[^"\\])*)"\s*\)/);
        return display ? [{ name: display[1] }] : [];
      });
      const snippet: SourceSnippet = {
        containers,
        ...(setup.length > 0 ? { setup } : {}),
        title: plan.row ? dataTitle(file, shape, plan, id, files, shapes) : testTitle(shape.lines, range, id),
        ...(plan.row ? { rows: [rowOf(file, shape, plan, files, shapes, rowLines)] } : {}),
        file: shown,
        path: posix.join(file.shownBase, shown),
        startLine: range.start + 1,
        endLine: end + 1,
        code: shape.lines.slice(range.start, end + 1).join("\n"),
        truncated,
        ...(truncated ? { omittedLines: range.end - end } : {}),
      };
      seen.push({ range, snippet });
      taken.set(id, seen);
      into.set(id, [...(into.get(id) ?? []), snippet]);
    }
  }
}

/** A row of data is short; one that is not keeps its opening lines and the lines around the case ID, and the viewer has the rest */
export const DEFAULT_ROW_LINES = 16;
/** Lines that open the element (the call and its first arguments) kept ahead of a window around the ID */
const ROW_HEAD_LINES = 3;
const ROW_GAP = "…";

/**
 * Which lines of a long row to show: all of it when it fits; else its opening lines, then, when the ID is not
 * among them, a window around the ID. A gap is a -1, drawn as a line holding only "…" so the cut is never silent.
 */
function rowLineSelection(row: LineRange, hit: number, limit: number): number[] {
  const total = row.end - row.start + 1;
  if (total <= limit) return Array.from({ length: total }, (_, i) => row.start + i);
  const span = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  if (hit < row.start + limit) return [...span(row.start, row.start + limit - 1), -1];
  const head = Math.min(ROW_HEAD_LINES, limit - 2);
  const budget = limit - head;
  const from = Math.min(Math.max(hit - Math.floor((budget - 1) / 2), row.start + head), row.end - budget + 1);
  const to = from + budget - 1;
  return [...span(row.start, row.start + head - 1), ...(from > row.start + head ? [-1] : []), ...span(from, to), ...(to < row.end ? [-1] : [])];
}

/** The arguments of a row written as a call of a declared type (`Rejected("ID", "Ab1")`), named by that type's parameters */
function rowArguments(file: SourceFile, shape: FileShape, element: BracketPair | undefined, files: SourceFile[], shapes: Map<SourceFile, FileShape>, shown: { kept: number[]; lines: string[]; indent: number }): DataRow["arguments"] {
  if (!element) return undefined;
  const typeName = file.text.slice(shape.starts[lineOf(shape.starts, element.open)], element.open).match(/\b([A-Z]\w*)\s*$/)?.[1];
  const type = typeName ? typeDeclaration(typeName, file, files, shapes) : undefined;
  if (!type) return undefined;
  const parameters = constructorParameters(type);
  // Blanked, not removed, so that what is found still lies where it does in the file
  const blanked = file.text.slice(element.open + 1, element.close).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, (comment) => comment.replace(/[^\n]/g, " "));
  const given = splitArgumentSpans(blanked);
  if (given.length === 0 || given.length > parameters.length || parameters.some((name) => name === undefined)) return undefined;
  const lengths = shown.lines.map((line, i) => (shown.kept[i] < 0 ? ROW_GAP.length : Math.max(0, line.length - shown.indent)));
  const codeOffset = (start: number): number | undefined => {
    const absolute = element.open + 1 + start;
    const line = lineOf(shape.starts, absolute);
    const index = shown.kept.indexOf(line);
    const column = absolute - shape.starts[line] - shown.indent;
    if (index < 0 || column < 0) return undefined;
    return lengths.slice(0, index).reduce((sum, length) => sum + length + 1, 0) + column;
  };
  let position = 0;
  const named = given.map((argument) => {
    const own = argument.text.match(/^(\w+)\s*=(?!=)\s*([\s\S]*)$/);
    if (own) return { name: own[1], value: own[2], written: true as const };
    return { name: parameters[position++]!, value: argument.text, at: codeOffset(argument.start) };
  });
  return named.every((pair) => parameters.includes(pair.name)) ? named.map((pair) => (pair.at === undefined ? { name: pair.name, value: pair.value, ...("written" in pair ? { written: true } : {}) } : pair)) : undefined;
}

/** `case` for `{ case -> … }`, `it` for a lambda that names nothing, and nothing for several parameters or a typed one */
function bodyParameterOf(body: string): string | undefined {
  const header = body.match(/^\s*([^{}\n]*?)->/)?.[1].trim();
  if (header === undefined) return "it";
  return /^\w+$/.test(header) ? header : undefined;
}

function rowOf(file: SourceFile, shape: FileShape, plan: SnippetPlan, files: SourceFile[], shapes: Map<SourceFile, FileShape>, rowLines: number): DataRow {
  const row = plan.row!;
  const kept = rowLineSelection(row, plan.hit ?? row.start, rowLines);
  const lines = kept.map((line) => (line < 0 ? "" : shape.lines[line]));
  const indent = Math.min(...lines.filter((line) => line.trim() !== "").map((line) => line.length - line.trimStart().length));
  const arguments_ = rowArguments(file, shape, plan.element, files, shapes, { kept, lines, indent });
  const bodyParameter = plan.lambda && bodyParameterOf(file.text.slice(plan.lambda.open + 1, plan.lambda.close));
  const code = lines.map((line, i) => (kept[i] < 0 ? ROW_GAP : line.slice(indent))).join("\n").trimEnd();
  return {
    ...(arguments_ && bodyParameter ? { bodyParameter } : {}), startLine: row.start + 1, endLine: row.end + 1, code, ...(kept.includes(-1) ? { truncated: true } : {}), ...(arguments_ ? { arguments: arguments_ } : {}) };
}

const MAX_HELPERS = 6;
const MAX_HELPER_LINES = 30;
const HELPER_DEPTH = 2;

/** Whether the line declares a function of this name (not a type, a value, or a call) */
function isFunctionDeclaration(line: string, name: string): boolean {
  const word = escapeRegExp(name);
  return (
    new RegExp(`\\b(?:fun|func|function|def)\\s+(?:<[^>\\n]*>\\s*)?(?:[\\w<>?,.]+\\.)?${word}\\s*\\(`).test(line) ||
    new RegExp(`^[ \\t]*(?:(?:public|private|protected|static|final|abstract|synchronized|default)\\s+)+[\\w<>\\[\\],.? ]*?\\b${word}\\s*\\(`).test(line)
  );
}

const SETUP_KOTEST = /^\s*(?:beforeSpec|beforeContainer|beforeEach|beforeTest|beforeAny|beforeInvocation)\s*\{/;
const SETUP_JUNIT = /@(?:BeforeEach|BeforeAll|BeforeClass|Before)\b/;
const MAX_SETUP_LINES = 15;
const MAX_SETUP_BLOCKS = 4;

/** The setup blocks written directly inside `scope`, not in a block nested in it */
function setupWithin(shape: FileShape, scope: BracketPair): SetupBlock[] {
  const inside = shape.braces.filter((pair) => contains(scope, pair.open));
  return inside
    .filter((pair) => !inside.some((outer) => outer !== pair && contains(outer, pair.open)))
    .flatMap((pair): SetupBlock[] => {
      const line = lineOf(shape.starts, pair.open);
      const lead = withLeadIn(shape.lines, { start: line, end: line });
      const isSetup = SETUP_KOTEST.test(shape.lines[line]) || SETUP_JUNIT.test(shape.lines.slice(lead.start, line + 1).join("\n"));
      if (!isSetup) return [];
      const end = lineOf(shape.starts, pair.close);
      const kept = Math.min(end, lead.start + MAX_SETUP_LINES - 1);
      const lines = shape.lines.slice(lead.start, kept + 1);
      const indent = Math.min(...lines.filter((text) => text.trim() !== "").map((text) => text.length - text.trimStart().length));
      return [{ startLine: lead.start + 1, endLine: end + 1, code: lines.map((text) => text.slice(indent)).join("\n").trimEnd(), truncated: kept < end }];
    });
}

const STRING = '"((?:\\\\.|[^"\\\\])*)"';
const NAME_FORMS = [
  new RegExp(`@DisplayName\\s*\\(\\s*${STRING}\\s*\\)`),
  new RegExp(`^\\s*(?:x?test|it|should|then)\\s*\\(\\s*${STRING}`, "m"),
  new RegExp(`^\\s*${STRING}\\s*(?:-\\s*)?\\{`, "m"),
  /^\s*(?:(?:x?test|it|should|then|context|describe)\s*)?\(\s*"""([\s\S]*?)"""/m,
  /\bfun\s+`([^`]+)`/,
];

/**
 * What the test is called: its @DisplayName, or the name it is declared with (a Kotest string, a backticked
 * Kotlin function). Only a name that mentions the case ID counts unless it is a @DisplayName, so a string
 * that merely sits nearby is not taken for it. A row of data has no name of its own here, so it gets none.
 */
function testTitle(lines: string[], range: LineRange, id: string): string | undefined {
  const text = lines.slice(range.start, Math.min(range.end, range.start + HEADER_LOOKAHEAD_LINES) + 1).join("\n");
  const idPattern = new RegExp(`(?<![\\w-])${escapeRegExp(id)}(?![\\w-])`);
  const named = NAME_FORMS.map((form, i) => ({ name: text.match(form)?.[1], display: i === 0 })).find((found) => found.name !== undefined && (found.display || idPattern.test(found.name)));
  if (!named?.name) return undefined;
  const plain = named.name.replace(/\\(.)/g, "$1").replace(/^[ \t]*\|/gm, "").replace(/\s*\n\s*/g, " ");
  return withoutLeadingId(plain, id);
}

/** A name without the case ID it starts with, which the sheet already shows; nothing when that was all it said */
function withoutLeadingId(name: string, id: string): string | undefined {
  // A name may head several IDs ("A-1, A-2: …"); they are all the sheet's, so none of them is the sentence
  const run = name.match(/^\s*(?:\[?[A-Z][A-Z0-9]*-\d+\]?\s*[,、&/]?\s*)+[:：\-–—.]?\s*/);
  if (run && new RegExp(`(?<![\\w-])${escapeRegExp(id)}(?![\\w-])`).test(run[0])) return name.slice(run[0].length).trim() || undefined;
  const title = name.replace(new RegExp(`^\\s*\\[?${escapeRegExp(id)}\\]?\\s*[:：,\\-–—.]?\\s*`), "").trim();
  return title === "" ? undefined : title;
}

const MAX_SYMBOL_CANDIDATES = 6;
const MIN_SYMBOL_LENGTH = 3;
const FUNCTION_HEADER = /\b(?:fun|func|function|def)\b/;
const CLASS_HEADER = /\b(?:class|object|interface|enum|record|struct|trait|companion)\b/;
const DECLARATION_START = /^\s*(?:@\w+|(?:public|private|protected|internal|static|final|abstract|open|override|data|sealed|enum|const|suspend|inline)\s|fun\s|func\s|function\s|def\s|class\s|object\s|interface\s|val\s|var\s|const\s|record\s)/;
const DECLARATIONS: { kind: "fun" | "type" | "value"; pattern: RegExp }[] = [
  { kind: "fun", pattern: /\b(?:fun|func|function|def)\s+(?:<[^>\n]*>\s*)?(?:[\w<>?,.]+\.)?(\w+)\s*\(/gd },
  { kind: "fun", pattern: /^[ \t]*(?:(?:public|private|protected|static|final|abstract|synchronized|default)\s+)+[\w<>\[\],.? ]*?\b(\w+)\s*\(/gmd },
  { kind: "type", pattern: /\b(?:class|interface|object|record|struct|trait|typealias)\s+(\w+)/gd },
  { kind: "value", pattern: /\b(?:val|var|const)\s+(\w+)\s*(?::[^=\n]+)?=/gd },
];

/** The header of the block a `{` opens: the text before it on its line, which says whether it is a function, a class or a lambda */
const blockHeader = (file: SourceFile, shape: FileShape, pair: BracketPair): string => file.text.slice(shape.starts[lineOf(shape.starts, pair.open)], pair.open);

/** The last line a declaration covers: its block, a literal it is set to, or its own line; a following declaration is not part of it */
function declarationEnd(file: SourceFile, shape: FileShape, kind: "fun" | "type" | "value", name: string, offset: number): number {
  const line = lineOf(shape.starts, offset);
  if (kind === "value") {
    const literal = shape.all
      .filter((pair) => pair.kind !== "{" && lineOf(shape.starts, pair.open) >= line && declaredName(file.text.slice(shape.starts[lineOf(shape.starts, pair.open)], pair.open)) === name)
      .sort((a, b) => a.open - b.open)[0];
    return literal && lineOf(shape.starts, literal.open) - line <= 1 ? lineOf(shape.starts, literal.close) : line;
  }
  const body = bodyBelow(shape, offset);
  if (!body) return line;
  const opens = lineOf(shape.starts, body.open);
  return shape.lines.slice(line + 1, opens + 1).some((text) => DECLARATION_START.test(text)) ? line : lineOf(shape.starts, body.close);
}

/** Every function, type and top-level or member value the files declare, by name; locals and parameters are left out so a name used all over a test is not a link everywhere */
function symbolIndex(files: SourceFile[], shapes: Map<SourceFile, FileShape>): Map<string, SourceSymbol[]> {
  const byName = new Map<string, SourceSymbol[]>();
  for (const file of files) {
    const shape = shapeOf(file, shapes);
    const path = posix.join(file.shownBase, relative(file.base, file.path).replaceAll("\\", "/"));
    for (const { kind, pattern } of DECLARATIONS) {
      for (const match of file.text.matchAll(pattern)) {
        const name = match[1];
        const at = (match as RegExpMatchArray & { indices: [number, number][] }).indices[1][0];
        if (name.length < MIN_SYMBOL_LENGTH) continue;
        const inside = shape.all.filter((pair) => contains(pair, at));
        const blocks = inside.filter((pair) => pair.kind === "{");
        if (blocks.some((pair) => FUNCTION_HEADER.test(blockHeader(file, shape, pair)))) continue;
        if (kind === "value" && (inside.some((pair) => pair.kind === "(") || !blocks.every((pair) => CLASS_HEADER.test(blockHeader(file, shape, pair))))) continue;
        const line = lineOf(shape.starts, at);
        const end = Math.min(declarationEnd(file, shape, kind, name, at), line + MAX_SNIPPET_LINES - 1);
        const start = withLeadIn(shape.lines, { start: line, end }).start;
        const known = byName.get(name) ?? [];
        if (known.some((other) => other.path === path && other.start === start + 1)) continue;
        byName.set(name, [...known, { path, start: start + 1, end: end + 1, line: line + 1 }]);
      }
    }
  }
  for (const [name, places] of byName) if (places.length > MAX_SYMBOL_CANDIDATES) byName.delete(name);
  return byName;
}

function mentionsTest(files: SourceFile[], name: string): boolean {
  const word = (text: string) => new RegExp(`(?<!\\w)${escapeRegExp(text)}(?!\\w)`);
  if (/\s/.test(name)) return files.some((file) => file.text.includes(name));
  const parts = name.split(/[.#]/).filter(Boolean);
  const method = parts.at(-1);
  if (!method) return false;
  const owner = parts.length > 1 ? parts[parts.length - 2] : undefined;
  return files.some((file) => word(method).test(file.text) && (owner === undefined || word(owner).test(file.text)));
}

/** Reads the files the patterns name and finds, for each ID, the test code that mentions it */
export async function buildSourceIndex(patterns: string[], ids: string[], options: { rowLines?: number; snippetLines?: number } = {}): Promise<SourceIndex> {
  const rowLines = Math.max(4, options.rowLines ?? DEFAULT_ROW_LINES);
  const snippetLines = Math.max(10, options.snippetLines ?? DEFAULT_SNIPPET_LINES);
  const { files } = await readSourceFiles(patterns);
  const found = new Map<string, SourceSnippet[]>();
  const mentions = new Map<string, SourceMention[]>();
  if (ids.length > 0) {
    // Longest first, so LOGIN-0020 is not read as LOGIN-002; the lookarounds keep an ID from matching inside a longer one
    const alternatives = [...ids].sort((a, b) => b.length - a.length).map(escapeRegExp).join("|");
    const pattern = new RegExp(`(?<![\\w-])(${alternatives})(?![\\w-])`, "g");
    const idSet = new Set(ids);
    const shapes = new Map<SourceFile, FileShape>();
    for (const file of files) snippetsInFile(file, idSet, pattern, found, mentions, files, shapes, rowLines, snippetLines);
  }
  const byPath = new Map(files.map((file) => [posix.join(file.shownBase, relative(file.base, file.path).replaceAll("\\", "/")), file.text]));
  let symbols: Map<string, SourceSymbol[]> | undefined;
  return {
    snippetsFor: (id) => found.get(id) ?? [],
    helpersOf(snippet) {
      symbols ??= symbolIndex(files, new Map());
      const declaredFunction = (name: string): { place: SourceSymbol; all: string[] } | undefined => {
        const places = symbols!.get(name) ?? [];
        const place = places.length === 1 ? places[0] : undefined;
        const text = place && byPath.get(place.path);
        if (!place || text === undefined) return undefined;
        const lines = text.split("\n");
        if (!isFunctionDeclaration(lines[place.line - 1] ?? "", name)) return undefined;
        return { place, all: lines.slice(place.start - 1, place.end) };
      };
      // `fixture.verifyFoo(…)` counts as well as `verifyFoo(…)`: only a name that is declared exactly once is followed, which is what keeps a library call out
      const calledIn = (code: string): string[] => [...new Set([...code.replace(/"(?:[^"\\]|\\.)*"/g, '""').matchAll(/(?<![\w])(?<!\bnew\s)(?:[A-Za-z_]\w*\??\s*\.\s*)?([A-Za-z_]\w*)\s*\(/g)].map((call) => call[1]))];
      // A function holds a check if it asserts, or a function it calls does, within HELPER_DEPTH calls
      const holdsCheck = (name: string, depth: number, seen: Set<string>): boolean => {
        const found = declaredFunction(name);
        if (!found || seen.has(name)) return false;
        const code = found.all.join("\n");
        if (assertionLines(code).length > 0) return true;
        if (depth <= 1) return false;
        seen.add(name);
        return calledIn(code).some((next) => holdsCheck(next, depth - 1, seen));
      };
      const shown = new Map<string, SourceHelper>();
      const show = (name: string): void => {
        const found = declaredFunction(name);
        if (!found || shown.has(name)) return;
        const { place, all } = found;
        if (place.path === snippet.path && place.line >= snippet.startLine && place.line <= snippet.endLine) return;
        const kept = all.slice(0, MAX_HELPER_LINES);
        const indent = Math.min(...kept.filter((line) => line.trim() !== "").map((line) => line.length - line.trimStart().length));
        shown.set(name, { name, path: place.path, startLine: place.start, code: kept.map((line) => line.slice(indent)).join("\n").trimEnd(), truncated: all.length > kept.length });
      };
      for (const name of calledIn(snippet.code)) {
        if (!holdsCheck(name, HELPER_DEPTH, new Set())) continue;
        show(name);
        // A helper that only dispatches shows the helpers it hands the check to, one level further
        const code = declaredFunction(name)?.all.join("\n") ?? "";
        if (assertionLines(code).length === 0) for (const next of calledIn(code)) if (holdsCheck(next, 1, new Set())) show(next);
      }
      return [...shown.values()].slice(0, MAX_HELPERS);
    },
    hasTest: (name) => mentionsTest(files, name),
    mentionsOf: (id) => mentions.get(id) ?? [],
    reachable(paths) {
      symbols ??= symbolIndex(files, new Map());
      const included = new Set(paths.filter((path) => byPath.has(path)));
      const queue = [...included];
      for (let path = queue.pop(); path !== undefined; path = queue.pop()) {
        for (const word of byPath.get(path)!.matchAll(/[A-Za-z_]\w*/g)) {
          for (const place of symbols.get(word[0]) ?? []) {
            if (included.has(place.path)) continue;
            included.add(place.path);
            queue.push(place.path);
          }
        }
      }
      return {
        files: Object.fromEntries([...included].map((path) => [path, byPath.get(path)!])),
        symbols: Object.fromEntries([...symbols].filter(([, places]) => places.every((place) => included.has(place.path)))),
      };
    },
  };
}
