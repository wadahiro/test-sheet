import { expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadTestCases, PARAM_END, PARAM_KEY_END, PARAM_START } from "./testCases";

const load = (yaml: string) => {
  const file = join(mkdtempSync(join(tmpdir(), "ts-param-")), "testcases.yaml");
  writeFileSync(file, yaml);
  return loadTestCases(file).testCases;
};

const YAML = `
metadata: { type_name: Login, id_prefix: LOGIN }
parameterized_tests:
  - id_prefix: LOGIN-REJECT-
    patterns:
      - { id: "01", input: "no digit" }
    template:
      name: "A password with {{input}} is rejected"
      steps:
        - action: "Set a password with {{input}}"
          expected: "Rejected, and the old one stays valid"
`;

test("a filled-in value is fenced with the key it came from, and only in the marked copy", () => {
  const [tc] = load(YAML);
  expect(tc.steps[0].action).toBe("Set a password with no digit");
  expect(tc.steps[0].actionMarked).toBe(`Set a password with ${PARAM_START}input${PARAM_KEY_END}no digit${PARAM_END}`);
});

test("text that uses no parameter carries no marked copy", () => {
  const [tc] = load(YAML);
  expect(tc.steps[0].expectedMarked).toBeUndefined();
});
