import assert from "node:assert/strict";
import test from "node:test";
import { availableStock, effectiveSkuPrice, emptyProductFilters, ensurePrimaryImage, filterProducts, fromVietnamDateTimeInput, productSpecFields, productSummary, removeProductImage, resolveNewProductKind, saleScheduleLabel, skuPriceError, stockAdjustment, validateProductDraft, vietnamDateTimeInput } from "../src/features/admin/model/products.ts";

const sku = (overrides = {}) => ({ id: "s1", sku: "BIKE-1", color: "Đỏ", size: "M", configuration: "Mặc định", price: 100000, listPrice: 100000, status: "ACTIVE", stockOnHand: 12, reserved: 2, ...overrides });
const image = (id, isPrimary = false) => ({ id, src: "/product.jpg", alt: "Ảnh sản phẩm", isPrimary, variantIds: ["s1"] });
const product = (overrides = {}) => ({ id: "p1", name: "Xe đạp đỏ", slug: "xe-dap-do", kind: "BIKE", categoryId: "bike", brandId: "brand", description: "Mô tả", specs: {}, images: [image("i1", true)], variants: [sku()], status: "ACTIVE", ...overrides });
const categories = [{ id: "bike", kind: "BIKE", active: true }, { id: "accessory", kind: "ACCESSORY", active: true }, { id: "hidden", kind: "BIKE", active: false }];

test("new product has explicit BIKE or ACCESSORY branch, unknown branch requires selection", () => {
  assert.equal(resolveNewProductKind("BIKE"), "BIKE");
  assert.equal(resolveNewProductKind("ACCESSORY"), "ACCESSORY");
  assert.equal(resolveNewProductKind(null), null);
  assert.equal(resolveNewProductKind("other"), null);
});

test("spec fields are kind/category-specific and retain custom fields", () => {
  const bike = productSpecFields("BIKE", "", { "Màu sơn": "Đỏ" });
  assert.ok(bike.includes("Khung") && bike.includes("Kích thước khung") && bike.includes("Màu sơn"));
  assert.ok(!bike.includes("Độ sáng (lm)"));
  const helmet = productSpecFields("ACCESSORY", "Mũ bảo hiểm");
  assert.ok(helmet.includes("Vòng đầu (cm)") && helmet.includes("Chuẩn gắn"));
  assert.ok(!helmet.includes("Khung") && !helmet.includes("Độ sáng (lm)"));
});

test("search, kind, status, category and brand filters compose", () => {
  const items = [product(), product({ id: "p2", name: "Mũ", slug: "mu", kind: "ACCESSORY", categoryId: "accessory", brandId: null, status: "DRAFT", variants: [sku({ sku: "HELMET-2" })] })];
  assert.deepEqual(filterProducts(items, { ...emptyProductFilters, query: "helmet-2", kind: "ACCESSORY", status: "DRAFT" }).map((p) => p.id), ["p2"]);
  assert.deepEqual(filterProducts(items, { ...emptyProductFilters, category: "bike", brand: "brand" }).map((p) => p.id), ["p1"]);
  assert.equal(filterProducts(items, { ...emptyProductFilters, query: "mũ", status: "ACTIVE" }).length, 0);
});

test("summary uses cover, effective price range and total available stock", () => {
  const p = product({ images: [image("i1"), image("i2", true)], variants: [sku(), sku({ id: "s2", listPrice: 200000, salePrice: 150000, stockOnHand: 4, reserved: 1 })] });
  assert.deepEqual(productSummary(p, 0), { image: p.images[1], low: 100000, high: 150000, stock: 13 });
  assert.equal(productSummary(product({ variants: [] })).low, null);
});

test("sale price applies inside schedule only and exposes schedule state", () => {
  const start = "2026-12-26T00:00:00.000Z";
  const end = "2026-12-27T00:00:00.000Z";
  const discounted = sku({ salePrice: 80000, saleStart: start, saleEnd: end });
  assert.equal(effectiveSkuPrice(discounted, Date.parse(start) - 1), 100000);
  assert.equal(effectiveSkuPrice(discounted, Date.parse(start)), 80000);
  assert.equal(effectiveSkuPrice(discounted, Date.parse(end) + 1), 100000);
  assert.equal(saleScheduleLabel(discounted, Date.parse(start) - 1), "Sắp giảm giá");
  assert.equal(saleScheduleLabel(discounted, Date.parse(end) + 1), "Đã kết thúc giảm giá");
  assert.equal(effectiveSkuPrice(sku({ salePrice: 80000 })), 80000);
});

test("sale and list prices require integer VND and valid time range", () => {
  assert.equal(skuPriceError(100000, 90000), "");
  assert.notEqual(skuPriceError(0), "");
  assert.notEqual(skuPriceError(100.5), "");
  assert.notEqual(skuPriceError(100000, 100000), "");
  assert.notEqual(skuPriceError(100000, 50.5), "");
  assert.notEqual(skuPriceError(100000, 90000, "wrong", "also wrong"), "");
  assert.notEqual(skuPriceError(100000, 90000, "2026-12-26"), "");
});

test("Vietnamese datetime conversion round-trips regardless of runtime time zone", () => {
  assert.equal(fromVietnamDateTimeInput("2026-12-26T07:15"), "2026-12-26T00:15:00.000Z");
  assert.equal(vietnamDateTimeInput("2026-12-26T00:15:00.000Z"), "2026-12-26T07:15");
});

test("stock adjustments require reason and never reduce stock below reserved", () => {
  assert.equal(availableStock(sku()), 10);
  assert.deepEqual(stockAdjustment(sku(), "DECREASE", 10, "Xuất kho"), { next: 2, available: 0, error: "" });
  assert.notEqual(stockAdjustment(sku(), "DECREASE", 11, "Xuất kho").error, "");
  assert.notEqual(stockAdjustment(sku(), "INCREASE", 0.5, "Nhập").error, "");
  assert.notEqual(stockAdjustment(sku(), "INCREASE", 1, "").error, "");
});

test("incomplete drafts can save but publishing requires catalog, image, description and sellable SKU", () => {
  const draft = product({ name: "", slug: "", categoryId: "", description: "", images: [], variants: [], status: "DRAFT" });
  assert.deepEqual(validateProductDraft(draft, [], categories, false), []);
  assert.ok(validateProductDraft(draft, [], categories, true).length >= 5);
  assert.deepEqual(validateProductDraft(product(), [], categories, true), []);
  assert.notEqual(validateProductDraft(product({ categoryId: "hidden" }), [], categories, true).length, 0);
  assert.notEqual(validateProductDraft(product({ categoryId: "accessory" }), [], categories, true).length, 0);
  assert.notEqual(validateProductDraft(product({ variants: [sku({ listPrice: 0, price: 0 })] }), [], categories, true).length, 0);
});

test("invalid slug, cross-product duplicate SKU and duplicate configuration are rejected", () => {
  assert.ok(validateProductDraft(product({ slug: "Xe Đạp" }), [], categories, false).length);
  assert.ok(validateProductDraft(product(), [product({ id: "p2" })], categories, false).length >= 2);
  assert.ok(validateProductDraft(product({ variants: [sku(), sku({ id: "s2", sku: "OTHER" })] }), [], categories, false).length);
  assert.equal(validateProductDraft(product(), [product()], categories, true).length, 0);
});

test("deleting cover selects another primary and clears SKU image references", () => {
  const p = product({ images: [image("i1", true), image("i2")], variants: [sku({ imageId: "i1" })] });
  const next = removeProductImage(p, "i1");
  assert.equal(next.images[0].id, "i2");
  assert.equal(next.images[0].isPrimary, true);
  assert.equal(next.variants[0].imageId, undefined);
  assert.equal(p.images.length, 2);
  assert.equal(ensurePrimaryImage([image("i1", true), image("i2", true)]).filter((i) => i.isPrimary).length, 1);
});
