// Kept free of imports: the browser bundle reads it too, and the generator's autolink rules share it so a case ID is
// recognised alike in Markdown and in the plain-text fields the page draws itself.

const WORD_CHAR = /[A-Za-z0-9_]/;

export const REGEX_SPECIALS = /[.*+?^${}()|[\]\\]/g;

/**
 * A reference must stand alone: "XPROJ-123" and "PROJ-123abc" are other words, not tickets. Only
 * ASCII word characters count, since CJK text runs straight into a number ("関連PROJ-123を見る").
 */
export function standsAlone(text: string, start: number, end: number): boolean {
  return !(start > 0 && WORD_CHAR.test(text[start - 1])) && !(end < text.length && WORD_CHAR.test(text[end]));
}

/**
 * Plain text cut into runs and the case IDs standing in it, for the fields the page shows as text rather than as
 * Markdown (preconditions, reasons, what a check was). Longest ID first, so "LOGIN-012" is not cut short by "LOGIN-01".
 */
export function splitCaseReferences(text: string, ids: readonly string[]): Array<string | { id: string }> {
  if (ids.length === 0) return [text];
  const alternatives = [...ids].sort((a, b) => b.length - a.length).map((id) => id.replace(REGEX_SPECIALS, "\\$&"));
  const re = new RegExp(alternatives.join("|"), "g");
  const parts: Array<string | { id: string }> = [];
  let last = 0;
  for (let match = re.exec(text); match; match = re.exec(text)) {
    const end = match.index + match[0].length;
    if (!standsAlone(text, match.index, end)) continue;
    if (match.index > last) parts.push(text.slice(last, match.index));
    parts.push({ id: match[0] });
    last = end;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}
