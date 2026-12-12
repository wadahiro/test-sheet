// Which lines of code state what is checked. Shared by the generator, which decides which helpers hold a check,
// and the page, which marks the lines.

/**
 * An assertion call, or a matcher after a value. Matched by name, as the rest of the source reading is, so a
 * home-grown assertion helper with another name is missed.
 */
const ASSERTION = /\b(?:assert[A-Z]\w*|assertThat|assertThrows|assertSoftly|expect\w*|verify\w*|should[A-Z]\w*|shouldBe|shouldNotBe|shouldThrow\w*)\b/;

/** Indexes (0-based) of the lines that state a check; text inside a string or a comment never counts */
export function assertionLines(code: string): number[] {
  return code.split("\n").flatMap((line, index) => {
    const text = line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'/g, '""').trim();
    if (text.startsWith("//") || text.startsWith("*") || text.startsWith("/*")) return [];
    return ASSERTION.test(text.replace(/\/\/.*$/, "")) ? [index] : [];
  });
}
