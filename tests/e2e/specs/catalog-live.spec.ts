import { expect, test } from "@playwright/test";

const office = process.env.E2E_BACKOFFICE_URL ?? "http://127.0.0.1:5180";

for (const width of [390, 768, 1440]) {
  test(`Admin publishes a persisted SKU visible to Storefront at ${width}px`, async ({
    page,
    browser,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    const login = await page.request.post(
      office + "/api/v1/internal/auth/login",
      {
        data: { username: "catalog-admin", password: "CatalogE2e123!" },
      },
    );
    expect(login.ok()).toBeTruthy();
    const slug = "catalog-live-" + width + "-" + Date.now();
    const name = "Xe kiểm thử " + width;
    await page.goto(office + "/admin/products/new");
    await page.getByLabel("Tên sản phẩm").fill(name);
    await page
      .locator("textarea[name=description]")
      .fill("Xe đạp thử nghiệm trên PostgreSQL cô lập");
    await page.getByLabel("Slug", { exact: true }).fill(slug);
    await page
      .getByRole("combobox", { name: "Danh mục", exact: true })
      .selectOption("road");
    await page.getByRole("button", { name: "Tạo bản nháp" }).click();
    await expect(page).toHaveURL(/\/admin\/products\/(?!new)[^/]+$/);
    const source = await page.request.get(
      office + "/api/v1/admin/products/giant-contend-3",
    );
    expect(source.ok()).toBeTruthy();
    const image = (await source.json()).images[0];
    await page.locator("summary", { hasText: "Ảnh sản phẩm" }).click();
    await page.getByRole("button", { name: "Thêm ảnh", exact: true }).click();
    await page.getByLabel("ID ảnh").fill(image.asset_id);
    await page
      .locator("details")
      .filter({ hasText: "ID ảnh" })
      .getByRole("checkbox")
      .check();
    await page.getByRole("button", { name: "Lưu danh sách ảnh" }).click();
    await expect(
      page.locator("summary", { hasText: "Ảnh sản phẩm (1)" }),
    ).toBeVisible();
    await page.locator("summary", { hasText: "Thêm SKU" }).click();
    await page.getByLabel("Mã SKU").fill(slug.toUpperCase());
    await page.getByLabel("Màu", { exact: true }).fill("Xanh");
    await page.getByLabel("Cỡ", { exact: true }).fill("M");
    await page.getByLabel("Giá niêm yết (VND)").fill("12900000");
    await page.getByRole("button", { name: "Thêm SKU", exact: true }).click();
    const sku = page.locator("details").filter({
      has: page.locator("summary", { hasText: slug.toUpperCase() }),
    });
    await sku.locator("summary").click();
    await sku.getByLabel("Số lượng điều chỉnh (+/−)").fill("3");
    await sku.getByLabel("Lý do").fill("Nhập thử");
    await sku.getByRole("button", { name: "Điều chỉnh tồn" }).click();
    await expect(sku).toContainText("Khả dụng 3");
    await page
      .getByRole("combobox", { name: "Thao tác" })
      .selectOption("publish");
    await page.getByRole("button", { name: "Đổi trạng thái" }).click();
    await expect(
      page
        .locator("p")
        .filter({ hasText: /^Đang bán$/ })
        .first(),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.screenshot({ path: testInfo.outputPath("admin.png") });

    const visitor = await browser.newContext({
      viewport: { width, height: 900 },
      baseURL: testInfo.project.use.baseURL,
    });
    try {
      const shop = await visitor.newPage();
      await shop.goto("/products?kind=BIKE&q=" + slug);
      await shop.getByRole("link", { name, exact: true }).click();
      await expect(shop).toHaveURL(new RegExp("/products/" + slug));
      await expect(
        shop.getByRole("heading", { name, exact: true }),
      ).toBeVisible();
      expect(
        await shop.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await shop.screenshot({ path: testInfo.outputPath("storefront.png") });
      await page
        .getByRole("combobox", { name: "Thao tác" })
        .selectOption("hide");
      await page.getByRole("button", { name: "Đổi trạng thái" }).click();
      await expect
        .poll(async () =>
          (await shop.request.get("/api/v1/products/" + slug)).status(),
        )
        .toBe(404);
    } finally {
      await visitor.close();
    }
  });
}
