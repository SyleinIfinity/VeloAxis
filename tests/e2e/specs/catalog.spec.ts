import { expect, test } from "@playwright/test";
import { products } from "../../../frontend/src/features/catalog/fixtures/products";
import {
  parseFilter,
  queryProducts,
} from "../../../frontend/src/features/catalog/model/catalog";

test("filters must match the same SKU and both price boundaries are inclusive", () => {
  const result = queryProducts(
    products,
    parseFilter(new URLSearchParams("q=R1&price_max=19000000&sale_only=true")),
  );
  expect(result.total).toBe(0); // Black is cheap; only green is on sale.
  const exact = queryProducts(
    products,
    parseFilter(new URLSearchParams("price_min=18900000&price_max=18900000")),
  );
  expect(exact.items.map((p) => p.slug)).toEqual(["veloaxis-r1"]);
  expect(
    parseFilter(new URLSearchParams("page=-2&price_min=-1&sort=unknown")),
  ).toMatchObject({ page: 1, min: undefined, sort: "featured" });
});
test("catalog pagination, filter URLs, reload and history", async ({
  page,
}) => {
  await page.goto("/products?kind=BIKE");
  await expect(page.getByRole("heading", { name: "8 sản phẩm" })).toBeVisible();
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page
    .getByLabel("Thương hiệu", { exact: true })
    .first()
    .selectOption("Giant");
  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByRole("heading", { name: "2 sản phẩm" })).toBeVisible();
  await page.reload();
  await expect(
    page.getByLabel("Thương hiệu", { exact: true }).first(),
  ).toHaveValue("Giant");
  await page.goBack();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("heading", { name: "8 sản phẩm" })).toBeVisible();
});
test("search empty state, sort and price validation", async ({ page }) => {
  await page.goto("/products?kind=BIKE&sort=price_asc");
  await expect(page.locator(".product-card h3").first()).toHaveText(
    "VeloAxis City 2",
  );
  await page.getByRole("spinbutton", { name: "Giá từ" }).first().fill("200");
  await page.getByRole("spinbutton", { name: "Giá đến" }).first().fill("100");
  await page.getByRole("button", { name: "Áp dụng giá" }).first().click();
  await expect(page.getByRole("alert")).toContainText("từ nhỏ đến lớn");
  await page
    .getByRole("textbox", { name: "Từ khóa" })
    .fill("khong-co-san-pham");
  await page.locator(".catalog-search").getByRole("button").click();
  await expect(
    page.getByRole("heading", { name: "Chưa có sản phẩm phù hợp" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Xóa bộ lọc", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "10 sản phẩm" }),
  ).toBeVisible();
});
test("mobile drawer keyboard handling and accessories", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/products");
  const trigger = page.getByRole("button", { name: "☷ Bộ lọc" });
  await trigger.click();
  const drawer = page.getByRole("dialog");
  await expect(
    drawer.getByRole("heading", { name: "Bộ lọc", exact: true }),
  ).toBeVisible();
  await drawer.getByLabel("Loại sản phẩm").selectOption("ACCESSORY");
  await page.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  await expect(trigger).toBeFocused();
  await expect(page.getByRole("heading", { name: "2 sản phẩm" })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("bad deep link page is normalized", async ({ page }) => {
  await page.goto("/products?page=999&kind=ACCESSORY");
  await expect(page).toHaveURL(/page=1/);
  await expect(page.getByRole("heading", { name: "2 sản phẩm" })).toBeVisible();
});
test("image failure has a readable fallback", async ({ page }) => {
  await page.route("**/catalog/bike-orange.svg", (r) => r.abort());
  await page.goto("/products?kind=BIKE");
  await expect(
    page.locator(".product-card .image-placeholder").first(),
  ).toHaveText("Ảnh chưa khả dụng");
});
test("loading and data-source failure are distinct from empty stock", async ({
  page,
}) => {
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/features/catalog/fixtures/products.ts",
    async (route) => {
      await blocked;
      await route.abort();
    },
  );
  await page.goto("/products");
  await expect(
    page.getByRole("status", { name: "Đang tải sản phẩm" }),
  ).toBeVisible();
  release();
  await expect(page.getByRole("alert")).toContainText("Chưa tải được sản phẩm");
  await expect(page.getByRole("button", { name: "Thử lại" })).toBeVisible();
  await expect(page.getByText("Hết hàng", { exact: true })).toHaveCount(0);
});
