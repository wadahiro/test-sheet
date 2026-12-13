import { expect, test } from "bun:test";
import { splitCaseReferences } from "./caseReferences";

const IDS = ["LOGIN-01", "LOGIN-012", "A-1"];

test("an ID in text becomes its own part, the longer ID winning over its prefix", () => {
  expect(splitCaseReferences("same as LOGIN-012, not LOGIN-01", IDS)).toEqual(["same as ", { id: "LOGIN-012" }, ", not ", { id: "LOGIN-01" }]);
});

test("an ID inside a longer word is left as text", () => {
  expect(splitCaseReferences("XA-1 and A-1b and LOGIN-0123", IDS)).toEqual(["XA-1 and A-1b and LOGIN-0123"]);
});

test("an ID touching CJK text still stands alone", () => {
  expect(splitCaseReferences("関連A-1を見る", IDS)).toEqual(["関連", { id: "A-1" }, "を見る"]);
});

test("with no IDs the text comes back whole", () => {
  expect(splitCaseReferences("anything", [])).toEqual(["anything"]);
});
