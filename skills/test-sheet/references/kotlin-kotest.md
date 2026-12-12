# Kotlin (Kotest)

The sample below was run through test-sheet; the table after it says what the page shows.

```kotlin
import io.kotest.core.spec.style.FunSpec
import io.kotest.datatest.withData

// Typed, one row per line, the case ID first, literals only: the row reads on its own above the test.
data class Rejected(val id: String, val password: String)

class PasswordPolicySpec : FunSpec({
    test("PWPOLICY-001: a strong password is accepted") {
        policy.accepts("Passw0rd!") shouldBe true
    }

    context("rejected passwords") {
        withData(
            Rejected("PWPOLICY-REJECT-01", "Ab1"),
            Rejected("PWPOLICY-REJECT-02", "Password"),
            Rejected("PWPOLICY-REJECT-03", "demo-user"),
        ) { row ->
            policy.accepts(row.password) shouldBe false
        }
    }
})

data class Plan(val id: String, val title: String, val days: Int)

private val PLANS = listOf(
    Plan("PWPOLICY-EXPIRE-01", "a trial password expires", 30),
    Plan("PWPOLICY-EXPIRE-02", "a standard password expires", 90),
)

class PasswordExpirySpec : FunSpec({
    // Named from the row's own title, so the page can show a sentence for each case
    withTests(Plan::title, PLANS) { plan ->
        policy.expiresAfter(plan.id) shouldBe plan.days
    }
})
```

## What the page shows

| Case | Shown |
|---|---|
| `PWPOLICY-001` | the `test("...")` block, titled "a strong password is accepted" (ID dropped) |
| `PWPOLICY-REJECT-0N` | the `Rejected(...)` row as **This case's data**, above the `withData` body, with "rejected passwords" above it as its container, with each value labelled in front by its parameter name (`Rejected(id: "…", password: "…")`), so `row.password` in the body can be matched to its value, and the value drawn as a chip after `row.password` in the body itself |
| `PWPOLICY-EXPIRE-0N` | the `Plan(...)` row above the test, and a title taken from the row's `title`: "a trial password expires" |

The YAML for the data-driven cases says in words what each row means (see the Java page for one); the page
puts those words and the code row side by side in the pattern table.

## Rules for Kotlin

- **Data-driven: a typed row class with literal values, the ID first, one row per line**, passed straight to
  `withData(...)` or kept in a variable in the same file and given to `withData(ROWS)`, `withTests(ROWS)`,
  `withContexts(ROWS)` or a loop (`ROWS.forEach { }`). The trailing comma keeps rows to one line each.
- **Declare the row class in a file `--tests` reads** (the same file is simplest). The page names each argument of
  the row by the class's parameter names (`password: "Ab1"` drawn in front of the value, like an editor's hint); without the declaration, or when an argument
  cannot be matched, only the raw row is shown.
- **Read the row through a named lambda parameter or `it`** (`{ row -> check(row.password) }`): the page draws the
  case's value after each `row.password` in the body. A lambda with several or typed parameters gets no chips.
- **Give the row a `title` and name the test from it**: `withTests(Plan::title, PLANS)`,
  `withTests({ "${it.id}: ${it.title}" }, PLANS)`. When the values are string or number literals in the row,
  the page shows the title as a sentence for each case. A plain `withData(Row(...))` has no title; the YAML
  pattern's words stand in.
- **Name single tests `test("ID: sentence")`** (or `"ID: sentence" { }` in a StringSpec). The sentence after
  the ID is the title.
- **Containers** (`context("...") { }`, `"..." - { }`, describe/given/when/and) show above the snippet; name
  them as the part of the behaviour the tests sit in.
- **Keep data and test in one file.** Data declared in another file leaves only the lines around the ID.
- **Avoid several loops over one data variable**: each is shown for every ID, because their filters are not
  evaluated.
- **Do not build IDs at run time** (`"PWPOLICY-${n}"`).
- An ID in a `//` or `/* */` comment is a mention, not a test.
