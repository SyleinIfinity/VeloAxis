import assert from "node:assert/strict";
import test from "node:test";
import { URLSearchParams } from "node:url";
import {
  categoryHierarchy,
  categoryParentOptions,
  resolveCatalogTab,
  taxonomySlug,
  validateCategoryParent,
  validateTaxonomySlug,
} from "../src/features/admin/model/taxonomy.ts";

const category = (id, parentId = null, kind = "BIKE", sortOrder = 0) => ({
  id, parentId, kind, sortOrder, name: id, slug: id,
  description: "", image: "", active: true,
});

test("tab is resolved from URL; unknown values default to categories", () => {
  assert.equal(resolveCatalogTab(new URLSearchParams("tab=brands").get("tab")), "brands");
  assert.equal(resolveCatalogTab("categories"), "categories");
  assert.equal(resolveCatalogTab(null), "categories");
  assert.equal(resolveCatalogTab("unknown"), "categories");
});

test("slug is generated from Vietnamese names", () => {
  assert.equal(taxonomySlug("  Xe Đạp Địa Hình  "), "xe-dap-dia-hinh");
  assert.equal(taxonomySlug("Giày & Mũ 2026"), "giay-mu-2026");
  assert.equal(taxonomySlug("!!"), "");
});

test("slug validation rejects empty, invalid and duplicate values; unchanged slug is valid", () => {
  const entries = [{ id: "a", slug: "xe-dap" }];
  assert.equal(validateTaxonomySlug(entries, { id: "a", slug: "xe-dap" }), "");
  assert.notEqual(validateTaxonomySlug(entries, { id: "b", slug: "xe-dap" }), "");
  assert.notEqual(validateTaxonomySlug(entries, { id: "b", slug: "" }), "");
  assert.notEqual(validateTaxonomySlug(entries, { id: "b", slug: "Xe Đạp" }), "");
  assert.equal(validateTaxonomySlug(entries, { id: "b", slug: "xe-dap-2" }), "");
});

test("parent choices exclude self, all descendants and a different kind", () => {
  const root = category("root");
  const categories = [
    root, category("child", "root"), category("grandchild", "child"),
    category("other"), category("accessory", null, "ACCESSORY"),
  ];
  assert.deepEqual(categoryParentOptions(categories, root).map((item) => item.id), ["other"]);
  assert.equal(validateCategoryParent(categories, { ...root, parentId: "other" }), "");
  for (const parentId of ["root", "child", "grandchild", "accessory", "missing"]) {
    assert.notEqual(validateCategoryParent(categories, { ...root, parentId }), "");
  }
});

test("kind change cannot leave a direct child linked to a different kind", () => {
  const root = category("root");
  const categories = [root, category("child", "root")];
  assert.notEqual(validateCategoryParent(categories, { ...root, kind: "ACCESSORY" }), "");
  assert.equal(validateCategoryParent(categories, root), "");
});

test("existing corrupt cycles cannot hang parent selection or hierarchy", () => {
  const categories = [category("a", "b"), category("b", "a"), category("c")];
  const draft = category("new");
  assert.deepEqual(categoryParentOptions(categories, draft).map((item) => item.id), ["c"]);
  assert.notEqual(validateCategoryParent(categories, { ...draft, parentId: "a" }), "");
  assert.equal(new Set(categoryHierarchy(categories).map(({ item }) => item.id)).size, 3);
});

test("hierarchy shows parents before children in configured sort order", () => {
  const categories = [
    category("child", "root", "BIKE", 0),
    category("root", null, "BIKE", 2),
    category("first", null, "BIKE", 1),
    category("orphan", "missing", "BIKE", 3),
  ];
  assert.deepEqual(categoryHierarchy(categories).map(({ item, depth }) => [item.id, depth]), [
    ["first", 0], ["root", 0], ["child", 1], ["orphan", 0],
  ]);
});
