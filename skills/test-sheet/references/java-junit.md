# Java (JUnit 5)

The sample below was run through test-sheet; the table after it says what the page shows.

```java
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class PasswordPolicyTest {

    @Test
    @DisplayName("PWPOLICY-001 a strong password is accepted")
    void acceptsStrongPassword() {
        assertTrue(policy.accepts("Passw0rd!"));
    }

    // One row per line, the case ID first. The pattern's words ("no digit") live in the YAML.
    @ParameterizedTest(name = "{0}")
    @CsvSource({
        "PWPOLICY-REJECT-01, Ab1",
        "PWPOLICY-REJECT-02, Password",
        "PWPOLICY-REJECT-03, demo-user"
    })
    void rejectsWeakPassword(String id, String password) {
        assertFalse(policy.accepts(password));
    }

    @Nested
    @DisplayName("when the password was used before")
    class Reuse {
        @Test
        @DisplayName("PWPOLICY-010 the previous password is rejected")
        void rejectsPrevious() {
            assertFalse(policy.accepts(previous));
        }
    }
}
```

## What the page shows

| Case | Shown |
|---|---|
| `PWPOLICY-001` | the method, titled "a strong password is accepted" (from `@DisplayName`, ID dropped) |
| `PWPOLICY-REJECT-0N` | the `@CsvSource` row as **This case's data**, above the test method; no title of its own |
| `PWPOLICY-010` | the method, with "when the password was used before" above it (the `@Nested` `@DisplayName`) |

The YAML for the data-driven cases says in words what each row means; the page puts those words and the
code row side by side in the pattern table:

```yaml
parameterized_tests:
  - id_prefix: PWPOLICY-REJECT-
    name: Rejected passwords
    category: Rejected passwords
    automation: automated
    patterns:
      - { id: "01", input: "fewer than 8 characters" }
      - { id: "02", input: "no digit" }
      - { id: "03", input: "the login ID itself" }
    template:
      name: "A password with {{input}} is rejected"
      steps:
        - action: "Set a new password with {{input}}"
          expected: "The password with {{input}} is rejected and the old one stays valid"
```

## Rules for Java

- **Data-driven: `@CsvSource`, ID in the first column, one row per line.** Each line is a row the page
  can show. A row that wraps over several lines is cut after 6.
- **`@CsvSource` rows have no parameter names on the page**: it shows the raw line. Keep the method's parameter
  names (`String id, String password`) in the same order as the columns, so the code below reads against it.
- **Single value: `@ValueSource(strings = {"ID"})`** works, for one ID per test.
- **Do not use `@MethodSource` for rows that carry the ID.** The page then shows the provider's lines
  around the ID, not the test, and no row. If a provider is unavoidable, also put the ID in the test's
  `@DisplayName` so the test is found.
- **Name each test with `@DisplayName("ID sentence")`.** The sentence after the ID becomes the title, so
  write it as what is checked. A `@ParameterizedTest` has no title of its own; the YAML carries it.
- **`@Nested` + `@DisplayName`** groups tests; the group name shows above each snippet.
- Keep the test body short (a body over 80 lines is cut) and call helpers for the detail; helpers in files
  `--tests` read are linked from the code.
- An ID in a `//` or `/* */` comment is a mention, not a test: use it to say which case another test covers.
