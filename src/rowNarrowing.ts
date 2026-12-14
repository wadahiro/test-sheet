// Which parts of a data-driven test's code belong to the row being shown, read from the text alone: nothing is
// evaluated, so a match is a guess. Callers dim what does not match rather than hide it, because a wrong guess
// must not make a real check invisible.

export interface RowValue {
  name: string;
  value: string;
}

const LITERAL = String.raw`"[^"\n]*"|[\w.]+`;
const unquoted = (text: string): string => text.trim().replace(/^"(.*)"$/s, "$1");

/** `Kind.A` and `A` name the same enum constant; a quoted string only equals the same string */
function sameValue(label: string, value: string): boolean {
  const a = unquoted(label);
  const b = unquoted(value);
  if (a === b) return true;
  if (/^\s*"/.test(label) || /^\s*"/.test(value)) return false;
  return a.split(".").at(-1) === b.split(".").at(-1);
}

/** Bracket depth change of a line, outside strings */
function depthChange(line: string): number {
  let depth = 0;
  for (const part of line.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/\/\/.*$/, "")) {
    if ("{([".includes(part)) depth++;
    else if ("})]".includes(part)) depth--;
  }
  return depth;
}

/**
 * Lines (0-based) of the `when (owner.prop) { … }` branches whose labels do not include the row's value for
 * `prop`. Nothing is dimmed unless one branch does match, so a label the reader's code writes in another form
 * leaves the code as it was.
 */
export function dimmedBranchLines(code: string, owner: string | undefined, row: readonly RowValue[]): number[] {
  if (!owner || row.length === 0) return [];
  const lines = code.split("\n");
  const head = new RegExp(String.raw`\bwhen\s*\(\s*${owner.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\s*\.\s*(\w+)\s*\)\s*\{\s*$`);
  const dimmed: number[] = [];
  for (let start = 0; start < lines.length; start++) {
    const value = head.exec(lines[start])?.[1];
    const given = row.find((entry) => entry.name === value)?.value;
    if (given === undefined) continue;
    const branches: { first: number; labels: string[] }[] = [];
    let depth = 0;
    let close = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (depth === 0) {
        const label = new RegExp(String.raw`^\s*((?:else|${LITERAL})(?:\s*,\s*(?:${LITERAL}))*)\s*->`).exec(lines[i]);
        if (label) branches.push({ first: i, labels: label[1].split(/\s*,\s*/) });
        else if (depthChange(lines[i]) < 0) {
          close = i;
          break;
        }
      }
      depth += depthChange(lines[i]);
      if (depth < 0) {
        close = i;
        break;
      }
    }
    const spans = branches.map((branch, i) => ({ ...branch, last: (branches[i + 1]?.first ?? close) - 1 }));
    const hit = (labels: string[]): boolean => labels.some((label) => label !== "else" && sameValue(label, given));
    if (!spans.some((span) => hit(span.labels))) continue;
    for (const span of spans) if (!hit(span.labels)) for (let line = span.first; line <= span.last; line++) dimmed.push(line);
  }
  return dimmed;
}

/**
 * Whether the block runs this row, going by an equality filter on the data in the block's opening line
 * (`CASES.filter { it.kind == Kind.A && it.on == true }`). Undefined when no such condition is there to read.
 */
export function runsRow(code: string, row: readonly RowValue[]): boolean | undefined {
  const filter = /\.filter\s*\{([^{}]*)\}/.exec(code.split("\n")[0] ?? "")?.[1];
  if (filter === undefined || filter.includes("||")) return undefined;
  let read = false;
  for (const part of filter.split("&&")) {
    const found = new RegExp(String.raw`^\s*(?:\w+\s*->\s*)?\w+\s*\.\s*(\w+)\s*==\s*(${LITERAL})\s*$`).exec(part);
    if (!found) continue;
    const given = row.find((entry) => entry.name === found[1])?.value;
    if (given === undefined) continue;
    read = true;
    if (!sameValue(found[2], given)) return false;
  }
  return read ? true : undefined;
}
