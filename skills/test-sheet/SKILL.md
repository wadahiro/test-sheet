---
name: test-sheet
description: Write and maintain testcases.yaml files for test-sheet, which renders them into one browsable HTML page, and write the automated test code that page links to. Use when adding or editing test cases, parameterized_tests (decision tables), preconditions, or the test code that --tests searches for case IDs, and when fixing test-sheet warnings or --strict failures.
---

# Writing for test-sheet

test-sheet turns `testcases.yaml` files into one self-contained HTML page. With `--tests <dir>` it also
searches test code for each case's ID and shows the code beside the case. What the page shows is only as
good as what the YAML and the test code say, so both are written with the page in mind.

The README is the reference for every key. This skill is the judgement around it: what to write, and what
the page does with it. Read `references/test-code.md` before writing or reshaping automated tests, then the page for the language:
`references/java-junit.md` (JUnit 5) or `references/kotlin-kotest.md` (Kotest). Each has a sample that was run
through the tool and the rules that follow from what it showed.

## Layout

- One `testcases.yaml` is one suite. Its folder path decides where it sits: the first two path segments
  under the scan root are the domain and the feature. A `README.md` there supplies a label from its first
  `# Heading`.
- `metadata` needs `type_name` and `id_prefix`. Cases are grouped into sections by `category`.

```yaml
metadata:
  type_name: Login
  id_prefix: LOGIN
test_cases:
  - id: LOGIN-001
    category: Basic flow
    name: Can log in with a valid ID and password
    preconditions:
      - A valid user account exists
    steps:
      - action: Enter the ID and password on the login screen
        expected: Redirected to the dashboard
```

## Cases

- **Pin the ID.** An unpinned case is numbered by position, so adding or reordering cases renumbers the rest
  and breaks every reference to them (test code, run records, tickets). Set `id` on every case. It must
  start with `<id_prefix>-`, use only letters, digits, `-` and `_`, and be unique across the whole scan root.
- **Name the behaviour, not the screen.** The name is the sentence a reviewer reads in the list.
- **One case, one thing checked.** Several unrelated checks in one case make a failure hard to place.
- **`preconditions` is a list of states, not steps.** Put what must already be true there. Long prose
  belongs in `notes` or `test_data`, where it does not become a long list of its own.
- `action` and `expected` are Markdown. A line holding only `-` means "nothing to check".
- Say how a case runs with `automation`: `manual` (default), `automated`, or `semi` (add `automation_note`
  saying what a person still checks). A case that stops applying is `status: obsolete` or `superseded` (with `superseded_by: <ID>` or a list of IDs, so the page links old and new); a
  temporary block is `skip` with a `reason`. Do not delete a case to express either.

## Parameterized tests

Use `parameterized_tests` as a small decision table: one template, a few patterns that differ only in a
value. Do not use it to hide cases that differ in steps.

```yaml
parameterized_tests:
  - id_prefix: LOGIN-REJECT-       # must start with <metadata.id_prefix>-
    name: Rejected passwords       # optional; headings use it instead of id_prefix
    category: Error handling
    preconditions: ["Signed in as {{role}}"]   # entry, template and pattern lists are added up
    patterns:
      - { id: "01", role: admin, input: "fewer than 8 characters" }
      - { id: "02", role: admin, input: "no digit", preconditions: ["The password policy is on"] }
    template:
      name: "A password with {{input}} is rejected"
      steps:
        - action: "Set a new password with {{input}}"
          expected: "The password with {{input}} is rejected and the old one stays valid"
```

- A pattern's `id` is appended to `id_prefix` to form the case ID. Pin it; it does not move when patterns do.
- Every other pattern key is a value for `{{key}}` in the template. `tags`, `automation`,
  `automation_note`, `layer`, `automation_reason`, `covered_by`, `dropped`, `notes` and `preconditions` are
  read as the case's own fields instead.
- The page shows the patterns side by side in each case, with columns whose value is the same everywhere
  muted. Name pattern keys so those columns read well, and give each value a short human phrase
  (`"no digit"`), not the raw literal the code uses.
- These are not read and raise a warning (an error with `--strict`): `test_data`, `status` and `skip` on the
  entry, the template or a pattern (unless the template uses that name as `{{key}}`), and a `{{key}}` that no
  pattern defines. Fix the YAML instead of ignoring the warning.
- Patterns that need different starting states can share one entry by setting `preconditions` per pattern.

## Linking automated tests

For an `automated` or `semi` case, put the case ID in the test code (see `references/test-code.md`) and run
with `--tests`. A case declared automated whose ID is in no test, or a `manual` case whose ID is in a test, is
warned about: the declaration or the code is out of date.

Add `--results <dir>` (JUnit XML such as Gradle's `build/test-results`) to show how each automated case's test
last ran. It matches on the case ID in the reported test name, so the ID must be in the test's name, not only
in a comment or a method name.

## Checking the result

```bash
bun run src/cli.ts <dir> --tests <test-dir> --out test-cases.html --strict
```

`--strict` writes the file and exits 1 if anything was warned about. Open the page, then check three things:
a data-driven case shows its row above the code, the pattern table has a column of code rows, the checks of
the test (✓ lines, plus any helper's) cover the case's expected results, and no warning is left unexplained. For layout or routing questions in the tool itself, see the project's `CLAUDE.md`.
