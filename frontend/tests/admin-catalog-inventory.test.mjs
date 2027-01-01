import test from "node:test";
import assert from "node:assert/strict";
import {
  slugify,
  descendants,
  parentChoices,
  categoryTree,
  normalizedOptions,
  positivePrice,
  validStockDelta,
  imageAssignments,
  normalizeObject,
  validJson,
  skuCombinations,
} from "../apps/backoffice/src/features/admin/catalog/catalogPolicy.ts";
const nodes = [
  { id: "a", name: "Xe đạp", kind: "BIKE", parent_id: null, sort_order: 1 },
  { id: "b", name: "Con", kind: "BIKE", parent_id: "a", sort_order: 2 },
  { id: "c", name: "Cháu", kind: "BIKE", parent_id: "b", sort_order: 1 },
  { id: "d", name: "Khác", kind: "BIKE", parent_id: null, sort_order: 2 },
  {
    id: "e",
    name: "Phụ kiện",
    kind: "ACCESSORY",
    parent_id: null,
    sort_order: 0,
  },
];
test("Vietnamese slug generated without altering existing slug", () => {
  assert.equal(slugify("Đồ đạp – Bánh Xe 26"), "do-dap-banh-xe-26");
});
test("parents exclude self, descendants and other kinds", () => {
  assert.deepEqual([...descendants(nodes, "a")], ["a", "b", "c"]);
  assert.deepEqual(
    parentChoices(nodes, "BIKE", "a").map((x) => x.id),
    ["d"],
  );
});
test("tree sorts parents before children; malformed cycles terminate", () => {
  assert.deepEqual(
    categoryTree(nodes).map((x) => x.row.id),
    ["e", "a", "b", "c", "d"],
  );
  const cycle = nodes.map((x) => (x.id === "a" ? { ...x, parent_id: "c" } : x));
  assert.equal(categoryTree(cycle).length, 5);
});
test("typed values preserve old object keys, numbers, booleans, lists", () => {
  const data = {
    weight_kg: 9.8,
    compatible: ["a", "b"],
    light: true,
    details: { valid: false },
    none: null,
  };
  assert.deepEqual(normalizeObject(data), data);
  assert.equal(validJson(data), true);
  assert.equal(validJson({ bad: NaN }), false);
});
test("option combinations use server-compatible primitive keys and default", () => {
  assert.equal(
    normalizedOptions(" Đen ", "M", { capacity: "650ml" }),
    "color=đen|size=m|capacity=650ml",
  );
  assert.equal(normalizedOptions("", "", {}), "DEFAULT");
  assert.equal(normalizedOptions("", "", { nested: [1] }), undefined);
});
test("price uses positive VND safe integers", () => {
  assert.equal(positivePrice(120000), true);
  for (const invalid of [0, -1, 1.5, NaN, Infinity])
    assert.equal(positivePrice(invalid), false);
});
test("gallery order normalized, duplicate assets/multiple primary/missing or >50 rejected", () => {
  assert.deepEqual(
    imageAssignments([
      { asset_id: "a", is_primary: true },
      { asset_id: "b" },
    ]).map((x) => x.sort_order),
    [0, 1],
  );
  for (const input of [
    [{ asset_id: "a" }, { asset_id: "a" }],
    [{ asset_id: "" }],
    [
      { asset_id: "a", is_primary: true },
      { asset_id: "b", is_primary: true },
    ],
    Array.from({ length: 51 }, (_, i) => ({ asset_id: String(i) })),
  ])
    assert.throws(() => imageAssignments(input));
});
test("stock adjustment rejects zero, fractions, under-reserved and overflow", () => {
  assert.equal(validStockDelta(5, 2, -3), true);
  for (const n of [0, -4, 1.5, 2147483647])
    assert.equal(validStockDelta(5, 2, n), false);
});

test("variant matrix deduplicates inputs, supports default and caps combinations", () => {
  assert.equal(skuCombinations("Đen, Trắng, Đen", "S,M", "", "").length, 4);
  assert.deepEqual(skuCombinations("", "", "", ""), [
    { color: "", size: "", options: {} },
  ]);
  assert.throws(() => skuCombinations("", "", "", "L"));
  assert.throws(() =>
    skuCombinations(
      Array.from({ length: 51 }, (_, i) => String(i)).join(","),
      "",
      "",
      "",
    ),
  );
});
