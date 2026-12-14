// Which lines of code state what is checked. Shared by the generator, which decides which helpers hold a check,
// and the page, which marks the lines.

/**
 * An assertion call, or a matcher after a value. Matched by name, as the rest of the source reading is, so a
 * home-grown assertion helper with another name is missed.
 */
const ASSERTION = /\b(?:assert[A-Z]\w*|assertThat|assertThrows|assertSoftly|expect\w*|verify\w*|should[A-Z]\w*|shouldBe|shouldNotBe|shouldThrow\w*)\b/;

let extraAssertions: RegExp | undefined;

/**
 * Names a project's own checks go by (fluent domain checks such as `hasItem(…)`), each a regular expression
 * matched as a whole word. Set once at start-up, in the generator and in the page, so both mark alike.
 * Returns the patterns that are not valid expressions, which are ignored.
 */
export function setAssertionNames(patterns: readonly string[]): string[] {
  const invalid: string[] = [];
  const valid = patterns.filter((pattern) => {
    try {
      new RegExp(pattern);
      return true;
    } catch {
      invalid.push(pattern);
      return false;
    }
  });
  extraAssertions = valid.length > 0 ? new RegExp(`\\b(?:${valid.join("|")})\\b`) : undefined;
  return invalid;
}

/** Indexes (0-based) of the lines that state a check; text inside a string or a comment never counts */
export function assertionLines(code: string): number[] {
  return code.split("\n").flatMap((line, index) => {
    const text = line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""').trim();
    if (text.startsWith("//") || text.startsWith("*") || text.startsWith("/*")) return [];
    const code = text.replace(/\/\/.*$/, "");
    return ASSERTION.test(code) || extraAssertions?.test(code) ? [index] : [];
  });
}
