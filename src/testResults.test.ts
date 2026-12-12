import { expect, test } from "bun:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { buildResultIndex } from "./testResults";

async function indexed(files: Record<string, string>, ids: string[]) {
  const dir = mkdtempSync(join(tmpdir(), "sheet-results-"));
  try {
    for (const [name, text] of Object.entries(files)) {
      mkdirSync(join(dir, name, ".."), { recursive: true });
      writeFileSync(join(dir, name), text);
    }
    const index = await buildResultIndex([dir], ids);
    return Object.fromEntries(ids.map((id) => [id, index.resultFor(id)]));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const suite = (body: string, timestamp = "2026-12-01T10:00:00Z") => `<?xml version="1.0" encoding="UTF-8"?>
<testsuite name="LoginTest" tests="3" skipped="1" failures="1" errors="0" timestamp="${timestamp}" time="0.5">
${body}
</testsuite>`;

test("a result is found by the ID in the test's name, and passed, failed and skipped are told apart", async () => {
  const found = await indexed(
    {
      "build/test-results/test/TEST-LoginTest.xml": suite(`
  <testcase name="LOGIN-001 can log in()" classname="LoginTest" time="0.1"/>
  <testcase name="LOGIN-002 a session is issued()" classname="LoginTest" time="0.2">
    <failure message="Expecting actual not to be blank &amp; more" type="java.lang.AssertionError">stack</failure>
  </testcase>
  <testcase name="LOGIN-003: logged out" classname="LoginTest" time="0.0"><skipped/></testcase>`),
    },
    ["LOGIN-001", "LOGIN-002", "LOGIN-003", "LOGIN-004"]
  );
  expect(found["LOGIN-001"]).toMatchObject({ status: "passed", tests: 1, ran: "2026-12-01T10:00:00.000Z" });
  expect(found["LOGIN-002"]).toMatchObject({ status: "failed", failed: 1, message: "Expecting actual not to be blank & more" });
  expect(found["LOGIN-003"]).toMatchObject({ status: "skipped", skipped: 1 });
  expect(found["LOGIN-004"]).toBeUndefined();
});

test("a case run once per row of data is failed if any row failed, and an ID is not read inside a longer one", async () => {
  const found = await indexed(
    {
      "TEST-Rows.xml": suite(`
  <testcase name="Rejected(id=PW-01, password=Ab1)" classname="Spec"/>
  <testcase name="PW-01 again" classname="Spec"><error message="boom"/></testcase>
  <testcase name="PW-010 other" classname="Spec"/>`),
    },
    ["PW-01", "PW-010"]
  );
  expect(found["PW-01"]).toMatchObject({ status: "failed", tests: 2, failed: 1 });
  expect(found["PW-010"]).toMatchObject({ status: "passed", tests: 1 });
});

test("the latest of several reports wins for the time, and a file that is not a report is ignored", async () => {
  const found = await indexed(
    {
      "a/TEST-A.xml": suite(`<testcase name="LOGIN-001 x"/>`, "2026-12-01T10:00:00Z"),
      "b/TEST-B.xml": suite(`<testcase name="LOGIN-001 y"/>`, "2026-12-02T09:00:00Z"),
      "c/notes.xml": "<notes>LOGIN-001</notes>",
    },
    ["LOGIN-001"]
  );
  expect(found["LOGIN-001"]).toMatchObject({ status: "passed", tests: 2, ran: "2026-12-02T09:00:00.000Z" });
});
