import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { buildSourceIndex } from "./testSources";
import { setAssertionNames } from "./assertions";

async function indexed(code: string, ids: string[], name = "Spec.kt") {
  const dir = mkdtempSync(join(tmpdir(), "sheet-sources-"));
  try {
    writeFileSync(join(dir, name), code);
    const index = await buildSourceIndex([dir], ids);
    return ids.map((id) => ({ snippets: index.snippetsFor(id), mentions: index.mentionsOf(id) }));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function snippets(code: string, ids = ["LOGIN-001"]) {
  return (await indexed(code, ids)).map((found) => found.snippets);
}

test("an ID in a comment is a mention, not a test, even inside or above another case's test", async () => {
  const [locked, unlock, shared, boundary] = await indexed(
    `class Spec : FunSpec({
    "LOGIN-001: a locked account cannot log in" {
        // The unlock path (LOGIN-002) is checked by hand: it needs the help desk's approval mail.
        check()
    }

    // Same rule as LOGIN-005, so this only checks the boundary.
    "LOGIN-006: the 6th failed attempt locks the account" { check() }
})`,
    ["LOGIN-001", "LOGIN-002", "LOGIN-005", "LOGIN-006"]
  );
  expect(locked.snippets).toHaveLength(1);
  expect(unlock).toEqual({ snippets: [], mentions: [{ file: "Spec.kt", path: expect.any(String), line: 3 }] });
  expect(shared.snippets).toEqual([]);
  expect(shared.mentions.map((mention) => mention.line)).toEqual([7]);
  expect(boundary.snippets.map((snippet) => snippet.title)).toEqual(["the 6th failed attempt locks the account"]);
  expect(boundary.mentions).toEqual([]);
});

test("a comment opener inside a single-quoted string does not hide the tests below it", async () => {
  const [first, second] = await indexed(
    `describe('login', () => {
  beforeEach(() => cy.intercept('/api/*'))
  it('LOGIN-001: logs in', () => { check() })
  it('opens http://host/x (LOGIN-002)', () => { check() })
})`,
    ["LOGIN-001", "LOGIN-002"],
    "login.spec.ts"
  );
  for (const found of [first, second]) {
    expect(found.snippets).toHaveLength(1);
    expect(found.mentions).toEqual([]);
  }
});

test("a block or doc comment above a test does not make it the case's test", async () => {
  const [found] = await indexed(
    `class J {
    /**
     * See LOGIN-001 for the rule.
     */
    @Test
    fun other() { check() }
    /* LOGIN-001 */ @Test fun another() { }
}`,
    ["LOGIN-001"]
  );
  expect(found.snippets).toEqual([]);
  expect(found.mentions.map((mention) => mention.line)).toEqual([3, 7]);
});

test("an ID in both a test's name and a comment is one test, and the comment is still noted", async () => {
  const [found] = await indexed(
    `class Spec : FunSpec({
    test("LOGIN-001: logs in at https://example.com//login") {
        // LOGIN-001 needs a fresh account
        check()
    }
})`,
    ["LOGIN-001"]
  );
  expect(found.snippets).toHaveLength(1);
  expect(found.snippets[0].title).toBe("logs in at https://example.com//login");
  expect(found.mentions.map((mention) => mention.line)).toEqual([3]);
});

test("filtered for loops show every multiline consumer for every data row", async () => {
  const [first, second] = await snippets(`private val ROWS = listOf(
    Row(false, "LOGIN-001"),
    Row(true, "LOGIN-002"),
)
class RotationSpec : FunSpec({
    context("before") {
        for (row in ROWS.filter { !it.reissued }) {
            test(row.id) { checkBefore(row) }
        }
    }
    context("after") {
        for (row in ROWS.filter { it.reissued }) {
            test(row.id) { checkAfter(row) }
        }
    }
})`, ["LOGIN-001", "LOGIN-002"]);
  for (const found of [first, second]) {
    expect(found).toHaveLength(2);
    expect(found[0].code).toContain("checkBefore(row)");
    expect(found[1].code).toContain("checkAfter(row)");
    expect(found[0].containers).toEqual([{ name: "before" }]);
    expect(found[1].containers).toEqual([{ name: "after" }]);
  }
  // The row is not part of the code: it is where the viewer opens the data, one row per case
  expect(first[0].rows).toEqual([{ startLine: 2, endLine: 2, code: 'Row(false, "LOGIN-001"),' }]);
  expect(second[1].rows).toEqual([{ startLine: 3, endLine: 3, code: 'Row(true, "LOGIN-002"),' }]);
  expect(first.every((snippet) => !snippet.code.includes("LOGIN-001"))).toBe(true);
});

for (const expression of ["ROWS.filter { it.enabled }.forEach { row ->", "ROWS.sortedBy { it.days }.forEach { row ->"]) {
  test(`selects the loop body after inline lambdas: ${expression}`, async () => {
    const [found] = await snippets(`val ROWS = listOf(Row("LOGIN-001"))

${expression}
    checkRow(row)
}`);
    expect(found).toHaveLength(1);
    expect(found[0].code).toContain("checkRow(row)");
    expect(found[0].truncated).toBe(false);
  });
}

test("derived data and inline-only blocks are not selected as loop bodies", async () => {
  const [found] = await snippets(`val ROWS = listOf(Row("LOGIN-001"))
val byId = ROWS.associateBy { it.id }
ROWS.filter { it.enabled }

ROWS.forEach { row ->
    checkRow(row)
}`);
  expect(found).toHaveLength(1);
  expect(found[0].code).toBe("ROWS.forEach { row ->\n    checkRow(row)\n}");
  expect(found[0].rows).toEqual([{ startLine: 1, endLine: 1, code: 'val ROWS = listOf(Row("LOGIN-001"))' }]);
});

test("multiple references on one loop line do not duplicate the body", async () => {
  const [found] = await snippets(`val ROWS = listOf(Row("LOGIN-001"))
class Spec {
    for (row in ROWS.filter { ROWS.contains(it) }) {
        checkRow(row)
    }
}`);
  expect(found).toHaveLength(1);
  expect(found[0].code).toContain("checkRow(row)");
});

for (const call of [
  'withTests<Row>(::name, ROWS)',
  'withTests({ "${it.id}: name" }, ROWS)',
  'withTests(nameFn = { it.id }, ts = ROWS)',
  'withContexts({ "${it.id}: context" }, ROWS)',
  'withData(ROWS)',
]) {
  test(`variable data feeds the full body of ${call}`, async () => {
    const [found] = await snippets(`private val ROWS = listOf(
    Row("LOGIN-001"),
)
class Spec : FreeSpec({
    ${call} { row ->
        checkRow(row)
    }
})`);
    expect(found).toHaveLength(1);
    expect(found[0].code).not.toContain('Row("LOGIN-001")');
    expect(found[0].rows).toEqual([{ startLine: 2, endLine: 2, code: 'Row("LOGIN-001"),' }]);
    expect(found[0].code).toContain(call);
    expect(found[0].code).toContain("checkRow(row)");
  });
}

test("dynamic contexts show their call instead of inventing a runtime name", async () => {
  const [found] = await snippets(`class Spec : FreeSpec({
    context("rotation") {
        withContexts(nameFn = { it.id }, ts = END_DATES) { row ->
            withData(ROWS) { value ->
                test("LOGIN-001: leaf") {
                    checkRow(row)
                }
            }
        }
    }
})`);
  expect(found[0].containers).toEqual([
    { name: "rotation" },
    { call: "withContexts(nameFn = { it.id }, ts = END_DATES)", each: "END_DATES" },
    { call: "withData(ROWS)", each: "ROWS" },
  ]);
});

test("hasTest finds a test by method, by class and method, or by a Kotest name", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sheet-sources-"));
  try {
    writeFileSync(join(dir, "DeleteBasicTest.kt"), `class DeleteBasicTest : FunSpec({\n    test("expired certificates are revoked") { }\n})\nfun testDeleteExpired() {}\n`);
    const index = await buildSourceIndex([dir], []);
    expect(index.hasTest("testDeleteExpired")).toBe(true);
    expect(index.hasTest("DeleteBasicTest.testDeleteExpired")).toBe(true);
    expect(index.hasTest("DeleteBasicTest#testDeleteExpired")).toBe(true);
    expect(index.hasTest("OtherTest.testDeleteExpired")).toBe(false);
    expect(index.hasTest("DeleteBasicTest.testDeleteExp")).toBe(false);
    expect(index.hasTest("expired certificates are revoked")).toBe(true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const PLANS_SPEC = `private data class Plan(val name: String, val seats: Int)
private val PLANS = listOf(
    Plan("無料プラン", 1),
    Plan(name = "有料プラン", seats = 10),
)
private val ROWS = listOf(
    Row("LOGIN-001"),
)
class ContractSpec : FunSpec({
    "契約がある" - {
        withContexts<Plan>(Plan::name, PLANS) { plan ->
            withTests<Row>(::leafName, ROWS) { row ->
                checkRow(plan, row)
            }
        }
    }
})`;

test("a data-driven container says what it goes over, how it is named and what the names are", async () => {
  const [all] = await snippets(PLANS_SPEC);
  // The row and the loop that consumes it are separate snippets here; the container belongs to the loop
  const found = all.filter((snippet) => snippet.containers?.length);
  expect(found).toHaveLength(1);
  expect(found[0].containers).toEqual([
    { name: "契約がある" },
    { call: "withContexts<Plan>(Plan::name, PLANS)", each: "PLANS", by: "Plan::name", names: ["無料プラン", "有料プラン"] },
  ]);
});

test("a call spread over lines is read the same, and unreadable names are left out as a whole", async () => {
  const [found] = await snippets(`private data class Plan(val name: String)
private val PLANS = listOf(Plan("無料プラン"), Plan(planName()))
class ContractSpec : FunSpec({
    withContexts<Plan>(
        Plan::name,
        PLANS,
    ) { plan ->
        test("LOGIN-001") { check(plan) }
    }
})`);
  expect(found[0].containers).toEqual([{ call: "withContexts<Plan>(Plan::name, PLANS)", each: "PLANS", by: "Plan::name" }]);
});

test("a test's own name becomes the sentence for what it checks, without the case ID it starts with", async () => {
  const ids = ["LOGIN-001", "LOGIN-002", "LOGIN-003", "LOGIN-004", "LOGIN-005"];
  const found = await snippets(
    `class Spec : FunSpec({
    test("LOGIN-001: can log in \\"fast\\"") { check() }
    "LOGIN-002 session issued" { check() }
})
class J {
    @Test
    @DisplayName("a session is issued after login")
    fun sessionIsIssued() { } // LOGIN-003
    @Test
    fun \`LOGIN-004: backticked name\`() { }
    @CsvSource("LOGIN-005, expired")
    fun rows() { }
}`,
    ids
  );
  // LOGIN-003 is only in a comment, so it names no test
  expect(found.map((list) => list[0]?.title)).toEqual(['can log in "fast"', "session issued", undefined, "backticked name", undefined]);
  expect(found[2]).toEqual([]);
});

test("a data row has no name of its own, so no sentence is made up for it", async () => {
  const [found] = await snippets(`withData(Row("LOGIN-001", "expired")) { checkRow(it) }`);
  expect(found.every((snippet) => snippet.title === undefined)).toBe(true);
});

async function withTree(files: Record<string, string>, run: (index: Awaited<ReturnType<typeof buildSourceIndex>>) => void) {
  const dir = mkdtempSync(join(tmpdir(), "sheet-symbols-"));
  try {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(join(dir, name, ".."), { recursive: true });
      writeFileSync(join(dir, name), text);
    }
    run(await buildSourceIndex([dir], ["LOGIN-001"]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const SPEC = `class Spec : FunSpec({
    test("LOGIN-001: mail body") {
        val mail = fetchMail("demo")
        assertMailBody(mail, EXPECTED_BODY)
    }
})`;
const MAIL = `package support

/** Compares a mail with the body the spec expects. */
fun assertMailBody(mail: Mail, expected: String) {
    val local = mail.body
    helperOfHelper(local)
}
fun fetchMail(user: String): Mail = Mail(user)
val EXPECTED_BODY = listOf(
    "Hello",
    "World",
)
data class Mail(val body: String)
fun helperOfHelper(text: String) = Unit
`;

test("names in a test lead to the files that declare them, and on to the files those use", async () => {
  await withTree({ "Spec.kt": SPEC, "support/Mail.kt": MAIL, "Unrelated.kt": "fun neverReached() { }" }, (index) => {
    const reached = index.reachable(index.snippetsFor("LOGIN-001").map((snippet) => snippet.path));
    expect(Object.keys(reached.files).sort()).toEqual(["Spec.kt", "support/Mail.kt"]);
    expect(reached.symbols.neverReached).toBeUndefined();
    // From the doc comment to the closing brace
    expect(reached.symbols.assertMailBody).toEqual([{ path: "support/Mail.kt", start: 3, end: 7, line: 4 }]);
    expect(reached.symbols.EXPECTED_BODY).toEqual([{ path: "support/Mail.kt", start: 9, end: 12, line: 9 }]);
    expect(reached.symbols.fetchMail[0]).toMatchObject({ start: 8, end: 8 });
  });
});

test("locals, parameters and constructor properties are not names to follow", async () => {
  await withTree({ "Spec.kt": SPEC, "support/Mail.kt": MAIL }, (index) => {
    const reached = index.reachable(["Spec.kt"]);
    for (const name of ["local", "mail", "expected", "user", "body", "text"]) expect(reached.symbols[name]).toBeUndefined();
  });
});

test("a name declared in several files lists them all, the reader's own file being the client's to prefer", async () => {
  await withTree({ "Spec.kt": SPEC, "support/Mail.kt": MAIL, "support/Other.kt": "fun helperOfHelper() { println(1) }" }, (index) => {
    const reached = index.reachable(["Spec.kt"]);
    expect(reached.symbols.helperOfHelper.map((place) => place.path).sort()).toEqual(["support/Mail.kt", "support/Other.kt"]);
  });
});

test("a name declared in too many places is dropped rather than linked everywhere", async () => {
  const many = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [`F${i}.kt`, "fun commonName() { }"]));
  await withTree({ "Spec.kt": `${SPEC}\nval x = commonName()`, ...many }, (index) => {
    expect(index.reachable(["Spec.kt"]).symbols.commonName).toBeUndefined();
  });
});

const DATA_SPEC = (nameFn: string, row = 'Row("LOGIN-001", "expired certificate", 30)') => `private data class Row(val id: String, val title: String, val days: Int)
private val ROWS = listOf(
    ${row},
)
class Spec : FunSpec({
    withTests<Row>(${nameFn}, ROWS) { row ->
        checkRow(row)
    }
})`;

for (const [form, nameFn, expected] of [
  ["a property reference", "Row::title", "expired certificate"],
  ["a lambda returning a property", "{ it.title }", "expired certificate"],
  ["a lambda with its own parameter", "{ row -> row.title }", "expired certificate"],
  ["a template over properties, without the ID it starts with", '{ "${it.id}: ${it.title} (${it.days} days)" }', "expired certificate (30 days)"],
  ["a function it cannot read", "::leafName", undefined],
  ["a template calling something", '{ "${describe(it)}" }', undefined],
] as const) {
  test(`a leaf test over data is named from its row: ${form}`, async () => {
    const [found] = await snippets(DATA_SPEC(nameFn));
    expect(found).toHaveLength(1);
    expect(found[0].title).toBe(expected);
  });
}

test("a name that is not a literal in the row is not made up", async () => {
  const [found] = await snippets(DATA_SPEC("Row::title", 'Row("LOGIN-001", titleFor(1), 30)'));
  expect(found[0].title).toBeUndefined();
});

test("a test that is named by the ID is its own test, not a row of data", async () => {
  const [found] = await snippets(`class Spec : FunSpec({
    test("LOGIN-001: can log in") { check() }
})`);
  expect(found).toHaveLength(1);
  expect(found[0].rows).toBeUndefined();
  expect(found[0].title).toBe("can log in");
});

test("a multi-line string name that heads several IDs is the test's name, not a row of data", async () => {
  for (const lead of ["test\n", ""]) {
    const [first, middle] = await snippets(
      `class S : FunSpec({\n    ${lead}    ("""AAA-019, AAA-065, AAA-066: shows the total\n            |on two lines""".trimMargin()) {\n        check()\n    }\n})\n`,
      ["AAA-019", "AAA-065"],
    );
    for (const found of [first[0], middle[0]]) {
      expect(found.rows).toBeUndefined();
      expect(found.title).toBe("shows the total on two lines");
      expect(found.code).toContain("check()");
    }
  }
});

test("a row written as a call of a declared type has its arguments named by the type's parameters", async () => {
  const [byPosition, byName] = await snippets(
    `data class Row(val id: String, val password: String, val days: Int)
class Spec : FunSpec({
    withData(
        Row("LOGIN-001", "Ab1", 30),
        Row(id = "LOGIN-002", days = 90, password = "Password"),
    ) { row -> check(row) }
})`,
    ["LOGIN-001", "LOGIN-002"]
  );
  const positional = byPosition[0].rows![0];
  expect(positional.arguments!.map(({ name, value }) => ({ name, value }))).toEqual([
    { name: "id", value: '"LOGIN-001"' },
    { name: "password", value: '"Ab1"' },
    { name: "days", value: "30" },
  ]);
  // Each label's offset leads to the value it names, so it can be drawn in front of it
  for (const argument of positional.arguments!) expect(positional.code.slice(argument.at).startsWith(argument.value)).toBe(true);
  const written = byName[0].rows![0].arguments!;
  expect(written.map(({ name, value, written: own }) => ({ name, value, own }))).toEqual([
    { name: "id", value: '"LOGIN-002"', own: true },
    { name: "days", value: "90", own: true },
    { name: "password", value: '"Password"', own: true },
  ]);
  expect(written.every((argument) => argument.at === undefined)).toBe(true);
});

test("a row spread over lines labels each argument where it is written", async () => {
  const [found] = await snippets(
    `data class Row(val id: String, val password: String)
class Spec : FunSpec({
    withData(
        Row(
            "LOGIN-001",
            "Ab1", // too short
        ),
    ) { row -> check(row) }
})`
  );
  const row = found[0].rows![0];
  for (const argument of row.arguments!) expect(row.code.slice(argument.at).startsWith(argument.value)).toBe(true);
});

test("a row of a type that is not declared in the code read gets no names, rather than guessed ones", async () => {
  const [found] = await snippets(`class Spec : FunSpec({
    withData(Row("LOGIN-001", "Ab1")) { row -> check(row) }
})`);
  expect(found[0].rows![0].arguments).toBeUndefined();
});

test("the name a test body gives its row is kept, so the page can show the row's values where the body reads them", async () => {
  const [named, unnamed, several] = await snippets(
    `data class Row(val id: String, val password: String)
class Spec : FunSpec({
    withData(Row("LOGIN-001", "Ab1")) { row -> check(row.password) }
    withData(Row("LOGIN-002", "Ab2")) { check(it.password) }
    withData(Row("LOGIN-003", "Ab3")) { a, b -> check(a) }
})`,
    ["LOGIN-001", "LOGIN-002", "LOGIN-003"]
  );
  expect(named[0].rows![0].bodyParameter).toBe("row");
  expect(unnamed[0].rows![0].bodyParameter).toBe("it");
  expect(several[0].rows![0].bodyParameter).toBeUndefined();
});

test("setup written directly around a test is kept, from the outer scope in", async () => {
  const [found] = await snippets(
    `class Spec : FunSpec({
    beforeTest {
        resetDatabase()
    }
    context("accounts") {
        beforeEach { seed("demo-user") }
        test("LOGIN-001: a session is issued") {
            check()
        }
    }
})`
  );
  expect(found[0].setup!.map((block) => block.code)).toEqual(["beforeTest {\n    resetDatabase()\n}", 'beforeEach { seed("demo-user") }']);
});

test("a JUnit @BeforeEach method is setup, and a block nested in a test is not", async () => {
  const [[found], [nested]] = (
    await indexed(
      `class T {
    @BeforeEach
    void signIn() {
        session = login();
    }

    @Test
    @DisplayName("LOGIN-001 shown")
    void shown() {
        assertThat(session).isNotNull();
    }

    @Test
    @DisplayName("LOGIN-002 nested")
    void nested() {
        run(() -> {
            beforeEach { }
        });
    }
}`,
      ["LOGIN-001", "LOGIN-002"],
      "T.java"
    )
  ).map((entry) => entry.snippets);
  expect(found.setup).toHaveLength(1);
  expect(found.setup![0].code).toContain("@BeforeEach");
  expect(nested.setup?.every((block) => block.code.includes("@BeforeEach"))).toBe(true);
});

async function helpersFor(files: Record<string, string>, id: string) {
  const dir = mkdtempSync(join(tmpdir(), "sheet-helpers-"));
  try {
    for (const [name, code] of Object.entries(files)) writeFileSync(join(dir, name), code);
    const index = await buildSourceIndex([dir], [id]);
    return index.snippetsFor(id).flatMap((snippet) => index.helpersOf(snippet));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test("only a helper that holds a check is shown, whether called plainly or on a receiver", async () => {
  const found = await helpersFor(
    {
      "Spec.kt": `class Spec {
    @Test
    @DisplayName("LOGIN-001 logs in")
    fun logsIn() {
        val session = loggedIn("demo-user")
        prepare()
        page.assertDone()
        Rejected("x")
    }
    private fun loggedIn(id: String): Session {
        val session = login(id)
        assertThat(session.token).isNotBlank()
        return session
    }
    private fun prepare() { warmUp() }
    private fun assertDone() { assertThat(true).isTrue() }
    data class Rejected(val id: String)
}`,
    },
    "LOGIN-001"
  );
  expect(found.map((helper) => helper.name)).toEqual(["loggedIn", "assertDone"]);
  expect(found[0].code).toContain("assertThat(session.token)");
});

test("a helper that only dispatches is shown with the helper that holds the check", async () => {
  const found = await helpersFor(
    {
      "Spec.kt": `class Spec {
    @Test
    @DisplayName("LOGIN-001 logs in")
    fun logsIn() { fixture.runFlow(Flow.A) }
    private fun runFlow(flow: Flow) = when (flow) { Flow.A -> doA() }
    private fun doA() { assertThat(1).isEqualTo(1) }
}`,
    },
    "LOGIN-001"
  );
  expect(found.map((helper) => helper.name)).toEqual(["runFlow", "doA"]);
});

test("a name declared twice is not shown, since which one is meant cannot be told", async () => {
  const found = await helpersFor(
    {
      "A.kt": `class A {
    @Test
    @DisplayName("LOGIN-001 logs in")
    fun logsIn() { loggedIn("x") }
    private fun loggedIn(id: String) { assertThat(id).isNotBlank() }
}`,
      "B.kt": `private fun loggedIn(id: String) { assertThat(id).isNotNull() }`,
    },
    "LOGIN-001"
  );
  expect(found).toEqual([]);
});

// One element holding several cases, as a state with a list of expected results does
const longRow = (entries: number) => `val ROWS = listOf(
    State(
        user = "demo",
        plan = "standard",
        expected = listOf(
${Array.from({ length: entries }, (_, i) => `            Expect("LOGIN-${String(i + 1).padStart(3, "0")}", "result ${i + 1}"),`).join("\n")}
        ),
    ),
)

class Spec : FunSpec({
    ROWS.forEach { row ->
        test("LOGIN-001 a row") { row.check() }
    }
})
`;

test("a row cut for length says so and keeps the lines around the case ID", async () => {
  const [found] = await snippets(longRow(30), ["LOGIN-020"]);
  const row = found[0].rows![0];
  expect(row.truncated).toBe(true);
  const lines = row.code.split("\n");
  expect(lines.filter((line) => line === "…").length).toBeGreaterThanOrEqual(1);
  expect(lines.length).toBeLessThanOrEqual(16 + 2);
  expect(row.code).toContain('Expect("LOGIN-020"');
  expect(lines[0]).toBe("State(");
});

test("an ID inside the opening lines keeps those lines and marks only the end", async () => {
  const [found] = await snippets(longRow(30), ["LOGIN-002"]);
  const row = found[0].rows![0];
  expect(row.truncated).toBe(true);
  expect(row.code).toContain('Expect("LOGIN-002"');
  expect(row.code.split("\n").at(-1)).toBe("…");
});

test("a row that fits is shown whole, unmarked", async () => {
  const [found] = await snippets(longRow(3), ["LOGIN-002"]);
  expect(found[0].rows![0].truncated).toBeUndefined();
  expect(found[0].rows![0].code).not.toContain("…");
});

const sharedTable = (extra: string) => `val CASES = listOf(Case("LOGIN-001", "a"), Case("LOGIN-002", "b"))

class Spec : FunSpec({
    include(withTests<Case>("login", CASES.filter { it.on }) { case ->
        case.run()
    })
    ${extra}
})
`;

test("a check that loops over the same table is not shown as the test that runs a row", async () => {
  const [found] = await snippets(sharedTable(`CASES.mapNotNull { case ->
        case.validate()
    }`), ["LOGIN-001"]);
  expect(found).toHaveLength(1);
  expect(found[0].code).toContain("case.run()");
});

test("a line marked test-sheet: ignore is not a consumer", async () => {
  const [found] = await snippets(sharedTable(`CASES.forEach { case -> // test-sheet: ignore
        case.validate()
    }`), ["LOGIN-001"]);
  expect(found).toHaveLength(1);
});

test("when no block registers tests, every consumer is still shown", async () => {
  const [found] = await snippets(`val CASES = listOf(Case("LOGIN-001", "a"))

fun a() {
    CASES.forEach { c ->
        c.one()
    }
    CASES.forEach { c ->
        c.two()
    }
}
`, ["LOGIN-001"]);
  expect(found.length).toBeGreaterThanOrEqual(2);
});

test("a project's own check names make a helper worth showing", async () => {
  const code = {
    "Spec.kt": `class Spec {
    @Test
    @DisplayName("LOGIN-001 logs in")
    fun logsIn() { fixture.checkItems() }
    private fun checkItems() { items.hasItem("a").exactly(1) }
}`,
  };
  expect(await helpersFor(code, "LOGIN-001")).toEqual([]);
  setAssertionNames(["has[A-Z]\\w*", "exactly"]);
  try {
    expect((await helpersFor(code, "LOGIN-001")).map((helper) => helper.name)).toEqual(["checkItems"]);
  } finally {
    setAssertionNames([]);
  }
});

const longBody = (lines: number) => `class Spec : FunSpec({
    test("LOGIN-001 long body") {
${Array.from({ length: lines }, (_, i) => `        step${i}()`).join("\n")}
    }
})
`;

test("a long test body is shown whole up to the limit, and a cut one says how many lines are left out", async () => {
  const dir = mkdtempSync(join(tmpdir(), "sheet-sources-"));
  try {
    writeFileSync(join(dir, "Spec.kt"), longBody(150));
    const whole = (await buildSourceIndex([dir], ["LOGIN-001"])).snippetsFor("LOGIN-001")[0];
    expect(whole.truncated).toBe(false);
    expect(whole.code).toContain("step149()");
    const cut = (await buildSourceIndex([dir], ["LOGIN-001"], { snippetLines: 40 })).snippetsFor("LOGIN-001")[0];
    expect(cut.truncated).toBe(true);
    expect(cut.code.split("\n").length).toBe(40);
    expect(cut.omittedLines).toBe(whole.endLine - whole.startLine + 1 - 40);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
