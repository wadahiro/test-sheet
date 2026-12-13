# Writing test code that test-sheet can show

Language pages with a tested sample each: `java-junit.md` (JUnit 5) and `kotlin-kotest.md` (Kotest). Read the one for the language in use; this page has the rules they share.

test-sheet finds a case's test by matching its ID in the files `--tests` names. It does not compile or
resolve anything, so how the test is written decides what the page can show. Everything below was checked
against the tool's output.

## The ID goes where the test or its row is

- **In the test's name or annotation**: the test is shown, titled by its own name.
  `@DisplayName("LOGIN-001 can log in")`, `"LOGIN-001: can log in" { ... }`, `test("LOGIN-001: ...") { }`.
  The ID is dropped from the title, so write the name as a sentence after it.
- **In the data a test runs over**: the test is shown, and the row holding the ID is shown above it as
  "This case's data" (and as a column in the pattern table). Write the ID inside the row.
- **In a comment only**: a mention, not a test. Use it to point at a case another test covers.

## Data-driven tests

The reader of a data-driven case sees the test body and, above it, the case's own row. So the row is where
the parameter values live; make it readable on its own.

1. **Put the ID in the row**, as a string literal: `Rejected("LOGIN-REJECT-02", "Password")`.
2. **Keep a row on one line.** The page keeps at most 6 lines of a row and cuts the rest. A long multi-line
   constructor call shows only its start.
3. **Keep the data and the test in the same file.** A loop over data declared in another file shows the
   lines around the ID instead of the row.
4. **Pass the data straight to the test or loop over a variable in the same file**:
   `withData(Row("ID", ...)) { }`, `val rows = listOf(Row("ID", ...))` with `rows.forEach { }`,
   `withTests(rows) { }`, `withContexts(rows) { }`, `withData(rows) { }`.
5. **Prefer a typed row** (`data class Row(...)`, a Java `record`) declared in a scanned file, with literal
   string or number values, so a test can be named from its row: `withTests(Row::title, ROWS)`,
   `{ it.title }`. A function reference or a non-literal value gives no name, and none is invented.
6. **Do not build IDs at run time** (`"LOGIN-00$n"`): the ID never appears as written.
7. **Several loops over one variable** are all shown for every ID, since their filters are not evaluated.
   Keep one loop per data variable when you can.

## Java and JUnit

- `@CsvSource` with the ID in a row, one row per line, works: the row is shown above the test method.
  Prefer it, with the ID as the first column.
- `@ValueSource(strings = {"LOGIN-001"})` works for a single ID per test.
- **`@MethodSource` does not link the test.** When the ID is in the provider method, the page shows the lines
  around the ID in the provider, not the test, and no row. Either put the ID in the test's `@DisplayName`,
  or use `@CsvSource`.
- `@Nested` classes with `@DisplayName` appear above a snippet as its containers.

## Kotest

- String containers (`"context" - { }`, `context("...") { }`, describe/given/when/and) appear above a snippet.
- `withTests` / `withContexts` calls with a name function (`::name`, `{ "${it.id}: ${it.title}" }`) are
  supported when the body opens on that line and continues below.

## Make the test readable against the case

The page lets a reviewer read the test against the case's preconditions and expected results, so write for that.

- **Say what is checked with a recognised assertion.** A line with `assertThat(...)`, `assertEquals(...)`,
  `verify(...)`, `shouldBe ...` or `should...` gets a ✓ in the margin. Lines are recognised by the call's name:
  a home-grown check under another name is not marked, so name such helpers `assert...`/`verify...`/`should...`
  or call a standard assertion inside them.
- **Put setup where the page finds it**: `@BeforeEach`, `@BeforeAll`, Kotest `beforeTest`/`beforeEach`/`beforeSpec`
  written in the same file, directly in the class or container the test sits in. It is listed above the code to
  read against `preconditions`. Setup inherited from a parent class or added by an extension or listener is not
  found, so say it in `preconditions` instead of relying on it being visible.
- **Hiding checks in a helper is fine, if the helper is findable.** A receiver-less call (`loggedIn(...)`, not
  `page.assertDone()`) to a helper whose name is declared once in the scanned files and whose body (up to 30
  lines) holds an assertion is shown, expanded, under **Checks in helpers this test calls**; one level only, at
  most 6. A helper with no check in it is left out. Two declarations of one name, or a helper in code `--tests`
  did not read, are not shown, and then the body reads as if it checked nothing.

## Show how the tests last ran (`--results`)

`--results <dir|glob>` reads JUnit XML (`build/test-results/test/TEST-*.xml`) and shows each automated case's last
result with its time. A result is found only through the case ID **in the test's reported name**, so the
`@DisplayName("LOGIN-001 ...")` / `test("LOGIN-001: ...")` rules above also decide this; a test reported as
`rejectsWeak()` has no ID to match and shows "No result". A data-driven name that holds the ID matches too.

## What the page does with the rest

- A test body longer than 80 lines is cut with a marker; keep the test short and move detail into helpers
  (above: a helper holding checks is shown with the test).
- Names in the code are links to their declaration when it is in a scanned file. Helpers in code `--tests` did
  not read cannot be opened, so point `--tests` at everything a reader should follow.
- Matching can miss a helper or what a test calls; **View whole file** opens the file in full.
