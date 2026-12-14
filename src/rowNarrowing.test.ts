import { expect, test } from "bun:test";
import { dimmedBranchLines, runsRow } from "./rowNarrowing";

const kindA = [{ name: "kind", value: "Kind.A" }];

const body = `withTests<Case>("x", CASES) { case ->
    when (case.kind) {
        Kind.A -> {
            checkA()
        }
        Kind.B, Kind.C -> {
            checkB()
        }
        else -> fail()
    }
    done()
}`;

test("the branches for other values of the row are dimmed, the matching one is not", () => {
  expect(dimmedBranchLines(body, "case", kindA)).toEqual([5, 6, 7, 8]);
});

test("a value written without its type still matches its label", () => {
  expect(dimmedBranchLines(body, "case", [{ name: "kind", value: "B" }])).toEqual([2, 3, 4, 8]);
});

test("nothing is dimmed when no branch matches, or the row has no such argument", () => {
  expect(dimmedBranchLines(body, "case", [{ name: "kind", value: "Kind.Z" }])).toEqual([]);
  expect(dimmedBranchLines(body, "case", [{ name: "other", value: "Kind.A" }])).toEqual([]);
  expect(dimmedBranchLines(body, undefined, kindA)).toEqual([]);
});

test("a block whose filter names another value does not run the row", () => {
  expect(runsRow(`withTests("x", CASES.filter { it.kind == Kind.B }) { case ->`, kindA)).toBe(false);
  expect(runsRow(`withTests("x", CASES.filter { it.kind == Kind.A && it.on == true }) { case ->`, [...kindA, { name: "on", value: "true" }])).toBe(true);
});

test("a filter that cannot be read leaves the block as it is", () => {
  expect(runsRow(`withTests("x", CASES.filter { it.kind == Kind.B || it.on }) { case ->`, kindA)).toBeUndefined();
  expect(runsRow(`withTests("x", CASES) { case ->`, kindA)).toBeUndefined();
});
