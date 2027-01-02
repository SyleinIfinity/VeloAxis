import { expect as baseExpect, test, type Page } from "@playwright/test";
test.describe.configure({ timeout: 120_000 });
test.use({ actionTimeout: 15000, navigationTimeout: 30000 });
const expect = baseExpect.configure({ timeout: 20_000 });
const office = "http://127.0.0.1:5280";
const api = "/api/v1";
const category = (
  id: string,
  name: string,
  parent_id: string | null,
  kind = "BIKE",
) => ({
  id,
  name,
  parent_id,
  kind,
  category_code: "DM-" + id,
  slug: id,
  sort_order: 0,
  image: "",
  cover: null,
  description: "",
  is_active: true,
  version: 1,
});
const cats = [
  category("root", "Xe kiểm thử", null),
  category("child", "Nhánh con", "root"),
  category("accessory", "Phụ kiện", null, "ACCESSORY"),
];
const brand = {
  id: "brand",
  name: "Hãng test",
  brand_code: "TH-000001",
  slug: "hang-test",
  country: "Việt Nam",
  logo_asset_id: "logo-1",
  image: "",
  description: "",
  is_active: true,
  version: 1,
};
const variant = {
  id: "v-1",
  sku: "SKU-TEST",
  barcode: null,
  color: "Đen",
  size: "M",
  list_price: 120000,
  status: "ACTIVE",
  version: 1,
  option_key: "color=đen|size=m",
  option_values: {},
  specs: {},
  on_hand: 5,
  reserved: 2,
  available: 3,
};
const product = {
  id: "p-1",
  product_code: "SP-000001",
  slug: "xe-test",
  name: "Xe test",
  kind: "BIKE",
  category: "root",
  brand: "brand",
  description: "Mô tả kiểm thử",
  specs: { weight_kg: 9.8, fit: true },
  model_name: "Mẫu",
  model_year: 2026,
  short_description: "",
  warranty_months: 12,
  source_info: {},
  version: 1,
  status: "DRAFT",
  sku_count: 1,
  on_hand: 5,
  reserved: 2,
  available: 3,
  variants: [variant],
  images: [
    {
      asset_id: "old-image",
      url: "",
      variant_id: null,
      sort_order: 0,
      is_primary: true,
      alt_text: "Ảnh cũ",
    },
  ],
};
const otherProduct = {
  ...product,
  id: "p-2",
  product_code: "SP-000003",
  slug: "xe-khac",
  name: "Xe khác",
  variants: [],
  images: [],
  sku_count: 0,
};
const stock = {
  variant_id: "v-1",
  sku: "SKU-TEST",
  product_id: "p-1",
  product_code: "SP-000001",
  product_name: "Xe test",
  on_hand: 5,
  reserved: 2,
  available: 3,
  version: 7,
};
const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEElEQVR4nGMQMgkDIgYIBQAQDgJxg37E2gAAAABJRU5ErkJggg==",
  "base64",
);
const pagination = <T>(items: T[]) => ({
  items,
  total: items.length,
  page: 1,
  page_size: 20,
  pages: 1,
});
async function setup(page: Page) {
  let model = structuredClone(product),
    row = { ...stock },
    brands = [brand],
    failUpload = false;
  const writes: {
    path: string;
    method: string;
    body: Record<string, unknown>;
  }[] = [];
  const reads: string[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname,
      method = req.method();
    if (method === "GET") reads.push(path + url.search);
    if (path === api + "/internal/me")
      return route.fulfill({
        json: {
          id: "admin-test",
          role: "ADMIN",
          status: "ACTIVE",
          username: "admin",
          employee_code: "QT-000001",
        },
      });
    if (path.endsWith("/raw"))
      return route.fulfill({ contentType: "image/png", body: png });
    if (path === api + "/media" && method === "POST") {
      const body = req.postData() ?? "";
      writes.push({ path, method, body: { multipart: body } });
      if (failUpload) {
        failUpload = false;
        return route.fulfill({ status: 503, json: { message: "Lỗi tải" } });
      }
      return route.fulfill({
        status: 201,
        json: {
          id: "uploaded-" + writes.length,
          purpose: "PRODUCT",
          url: "",
          status: "READY",
        },
      });
    }
    if (path === api + "/admin/categories" && method === "GET")
      return route.fulfill({ json: cats });
    if (path === api + "/admin/brands" && method === "GET")
      return route.fulfill({ json: brands });
    if (path === api + "/admin/products" && method === "GET")
      return route.fulfill({ json: pagination([model, otherProduct]) });
    if (path === api + "/admin/products/" + model.id && method === "GET")
      return route.fulfill({ json: model });
    if (path === api + "/admin/products/" + otherProduct.id && method === "GET")
      return route.fulfill({ json: otherProduct });
    if (path === api + "/staff/inventory")
      return route.fulfill({ json: [row], headers: { "X-Total-Count": "1" } });
    if (path === api + "/staff/inventory/v-1/count-preview") {
      const count = Number(url.searchParams.get("counted_on_hand"));
      return route.fulfill({
        json: {
          variant_id: row.variant_id,
          expected_version: row.version,
          on_hand: row.on_hand,
          reserved: row.reserved,
          counted_on_hand: count,
          delta_on_hand: count - row.on_hand,
          can_adjust: count >= row.reserved,
        },
      });
    }
    if (path === api + "/staff/inventory/v-1/reservations")
      return route.fulfill({
        json: pagination([
          {
            order_id: "order-1",
            order_code: "VA-000001",
            sku: row.sku,
            quantity: 2,
            reserved_at: "2026-12-29T01:00:00Z",
            expires_at: "2026-12-30T01:00:00Z",
          },
        ]),
      });
    if (path === api + "/admin/inventory/movements")
      return route.fulfill({
        json: pagination([
          {
            movement_code: "BDK-000001",
            stocktake_code: "PKK-000014",
            variant_id: row.variant_id,
            sku: row.sku,
            order_code: null,
            kind: "ADJUST",
            delta_on_hand: -1,
            delta_reserved: 0,
            reason: "Kiểm thử",
            employee_code: "QT-000001",
            actor_name: "Admin test",
            created_at: "2026-12-29T01:00:00Z",
          },
        ]),
      });
    if (method !== "GET") {
      const body = req.postDataJSON();
      writes.push({ path, method, body });
      if (path === api + "/admin/brands") {
        const result = { ...brand, ...body, id: "new-brand" };
        brands = [...brands, result];
        return route.fulfill({ status: 201, json: result });
      }
      if (path === api + "/admin/products") {
        model = {
          ...model,
          ...body,
          id: "p-new",
          product_code: "SP-000002",
          category: body.category_id ?? null,
          brand: body.brand_id ?? null,
          variants: [],
          images: [],
          sku_count: 0,
          version: 1,
        };
        return route.fulfill({ status: 201, json: model });
      }
      if (path === api + "/admin/products/" + model.id && method === "PATCH") {
        if (body.version !== model.version)
          return route.fulfill({
            status: 409,
            json: { detail: "VERSION_CONFLICT" },
          });
        const { category_id, brand_id, version: ignored, ...patch } = body;
        void ignored;
        model = {
          ...model,
          ...patch,
          category: category_id,
          brand: brand_id,
          version: model.version + 1,
        };
        return route.fulfill({ json: model });
      }
      if (path === api + "/admin/products/" + model.id + "/variants") {
        const v = {
          ...variant,
          ...body,
          id: "v-new-" + model.variants.length,
          version: 1,
          option_key:
            [
              body.color && "color=" + body.color.trim().toLowerCase(),
              body.size && "size=" + body.size.trim().toLowerCase(),
            ]
              .filter(Boolean)
              .join("|") || "DEFAULT",
        };
        model = {
          ...model,
          variants: [...model.variants, v],
          sku_count: model.variants.length + 1,
        };
        return route.fulfill({ status: 201, json: v });
      }
      if (path === api + "/admin/variants/v-1") {
        if (body.version !== model.variants[0].version)
          return route.fulfill({
            status: 409,
            json: { detail: "VERSION_CONFLICT" },
          });
        const v = {
          ...model.variants[0],
          ...body,
          version: model.variants[0].version + 1,
        };
        model = { ...model, variants: [v, ...model.variants.slice(1)] };
        return route.fulfill({ json: v });
      }
      if (path === api + "/admin/products/" + model.id + "/images") {
        if (body.version !== model.version)
          return route.fulfill({
            status: 409,
            json: { detail: "VERSION_CONFLICT" },
          });
        model = {
          ...model,
          images: body.images.map((i: (typeof product.images)[number]) => ({
            ...i,
            url: "",
          })),
          version: model.version + 1,
        };
        return route.fulfill({ json: model });
      }
      if (path === api + "/admin/variants/v-1/stock-adjustments") {
        row = {
          ...row,
          on_hand: row.on_hand + body.delta_on_hand,
          available: row.available + body.delta_on_hand,
          version: row.version + 1,
        };
        return route.fulfill({
          json: { id: row.variant_id, ...row, movement_code: "BDK-000001" },
        });
      }
    }
    return route.fulfill({
      status: 404,
      json: { message: "Không tìm thấy trong dữ liệu kiểm thử" },
    });
  });
  return {
    writes,
    reads,
    externalUpdate: (patch: Partial<typeof product>) => {
      model = { ...model, ...patch, version: model.version + 1 };
    },
    fail: () => {
      failUpload = true;
    },
  };
}
async function upload(
  page: Page,
  scope = page.locator(".catalog-media-picker").last(),
) {
  await scope
    .locator("input[type=file]")
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: png });
  await scope.getByRole("button", { name: "Tải tệp", exact: true }).click();
}
test("legacy tabs, category parents and new brand logo via multipart", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(office + "/admin/categories");
  await expect(page).toHaveURL(office + "/admin/catalog?tab=categories");
  await page.getByRole("button", { name: /Xe kiểm thử/ }).click();
  await expect(page.getByLabel("Danh mục cha").locator("option")).toHaveCount(
    1,
  );
  await page.goto(office + "/admin/brands");
  await expect(page).toHaveURL(office + "/admin/catalog?tab=brands");
  await page.getByRole("button", { name: "Thêm thương hiệu" }).click();
  await page.getByLabel("Tên", { exact: true }).fill("Hãng mới");
  await expect(page.getByLabel("Slug")).toHaveValue("hang-moi");
  await upload(page);
  await expect(
    page.getByText("Đã tải tệp. Cần lưu liên kết để gắn ảnh."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.getByRole("button", { name: /Hãng mới/ })).toBeVisible();
  expect(state.writes[0].body.multipart).toContain('name="purpose"');
  expect(state.writes[0].body.multipart).toContain("BRAND");
  expect(state.writes[0].body.multipart).not.toContain('name="target_id"');
  expect(state.writes[1].body).toMatchObject({
    name: "Hãng mới",
    logo_asset_id: "uploaded-1",
  });
});
test("explicit new product kind, draft then SKU creation", async ({ page }) => {
  const state = await setup(page);
  await page.goto(office + "/admin/products/new");
  await page.getByRole("button", { name: /Phụ kiện Chất liệu/ }).click();
  await page.getByLabel("Tên sản phẩm").fill("Mũ mới");
  await page
    .locator("#product-info select[name=category]")
    .selectOption("accessory");
  await page.getByRole("button", { name: "Tạo bản nháp" }).click();
  await expect(page).toHaveURL(office + "/admin/products/p-new");
  await page.locator("summary").filter({ hasText: "Thêm SKU" }).click();
  const sku = page
    .locator("details.catalog-sku")
    .filter({ has: page.locator("summary").filter({ hasText: "Thêm SKU" }) });
  await sku.getByLabel("Mã SKU").fill("MU-MOI");
  await sku.getByLabel("Giá niêm yết (VND)").fill("90000");
  await sku.getByLabel("Tồn ban đầu").fill("2");
  await sku.getByRole("button", { name: "Thêm SKU", exact: true }).click();
  await expect(page.getByText("MU-MOI", { exact: true })).toBeVisible();
  expect(state.writes[0].body).toMatchObject({
    kind: "ACCESSORY",
    slug: "mu-moi",
    category_id: "accessory",
  });
  expect(state.writes[1].body).toMatchObject({
    sku: "MU-MOI",
    list_price: 90000,
    initial_stock: 2,
  });
});
test("SKU price confirmation separates stock; image failure retains old gallery", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(office + "/admin/products/p-1");
  await page.locator("summary").filter({ hasText: "SKU-TEST" }).click();
  const sku = page.locator("details.catalog-sku").first();
  await sku.getByLabel("Giá niêm yết (VND)").fill("150000");
  await sku.getByRole("button", { name: "Lưu SKU" }).click();
  await expect(page.getByRole("dialog")).toContainText("SKU-TEST");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xác nhận" })
    .click();
  await expect(
    page.locator("summary").filter({ hasText: "SKU-TEST" }),
  ).toContainText("150.000");
  expect(state.writes[0].body).not.toHaveProperty("initial_stock");
  await page.getByRole("button", { name: "Thêm ảnh", exact: true }).click();
  const gallery = page.locator(".catalog-gallery-row").last();
  await gallery.getByLabel("Ảnh dùng cho").selectOption("v-1");
  state.fail();
  await upload(page, gallery.locator(".catalog-media-picker"));
  await expect(gallery.getByRole("alert")).toBeVisible();
  await gallery.getByRole("button", { name: "Thử lại tệp" }).click();
  await expect(
    gallery.getByText("Đã tải tệp. Cần lưu liên kết để gắn ảnh."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Lưu thư viện ảnh" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xác nhận" })
    .click();
  await expect
    .poll(() => state.writes.some((w) => w.method === "PUT"))
    .toBeTruthy();
  const saved = state.writes.find((w) => w.method === "PUT")!;
  expect(saved.body.images).toMatchObject([
    { asset_id: "old-image", sort_order: 0, is_primary: true },
    { asset_id: "uploaded-3", variant_id: "v-1", sort_order: 1 },
  ]);
  expect(state.writes[2].body.multipart).toContain("v-1");
});
test("count preview rejects below reserved; sends exact version and idempotency once", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(office + "/admin/inventory?variant=v-1&sku=SKU-TEST");
  await expect(page.getByRole("heading", { name: "SKU-TEST" })).toBeVisible();
  await expect(page.getByRole("link", { name: "VA-000001" })).toHaveAttribute(
    "href",
    "/admin/orders/order-1",
  );
  await page.getByRole("button", { name: "Điều chỉnh tồn" }).click();
  await page.getByLabel("Cách điều chỉnh").selectOption("count");
  const count = page.getByRole("spinbutton", {
    name: "Số đếm thực tế",
    exact: true,
  });
  await count.fill("1");
  await expect(
    page.getByText("Không thể điều chỉnh với lượng giữ hiện tại."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Ghi điều chỉnh" }),
  ).toBeDisabled();
  await count.fill("4");
  await page.getByLabel("Lý do", { exact: true }).fill("Kiểm thử số đếm");
  await page.getByRole("button", { name: "Ghi điều chỉnh" }).click();
  await expect(page.getByRole("dialog")).toContainText("5 → 4");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xác nhận" })
    .click();
  await expect(page.getByText("Đã lưu BDK-000001")).toBeVisible();
  expect(state.writes).toHaveLength(1);
  expect(state.writes[0].body).toMatchObject({
    delta_on_hand: -1,
    counted_on_hand: 4,
    expected_version: 7,
    idempotency_key: expect.any(String),
  });
});
test("inventory tabs, movements and responsive catalog at required widths", async ({
  page,
}) => {
  await setup(page);
  await page.goto(office + "/admin/stocktakes");
  await expect(page).toHaveURL(office + "/admin/inventory?tab=stocktakes");
  await page.getByRole("button", { name: "Biến động", exact: true }).click();
  await expect(page.getByText("BDK-000001 · SKU-TEST")).toBeVisible();
  await expect(page.getByRole("link", { name: "PKK-000014" })).toHaveAttribute(
    "href",
    "/admin/inventory?tab=stocktakes&code=PKK-000014",
  );
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(office + "/admin/products");
    await expect(page.getByRole("link", { name: /Xe test/ })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.getByRole("link", { name: /Xe test/ }).click();
    await expect(page.getByRole("heading", { name: "Xe test" })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("matrix can omit an unsellable combination without sending a write", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(office + "/admin/products/p-1");
  await page
    .locator("summary")
    .filter({ hasText: "Tạo nhiều tổ hợp SKU" })
    .click();
  await page.getByLabel("Danh sách màu").fill("Xanh, Trắng");
  await page.getByLabel("Danh sách cỡ").fill("S, L");
  await page.getByRole("button", { name: "Tạo tổ hợp", exact: true }).click();
  await expect(page.getByRole("button", { name: "Lưu SKU này" })).toHaveCount(
    4,
  );
  await page.getByRole("button", { name: "Bỏ tổ hợp" }).first().click();
  await expect(page.getByRole("button", { name: "Lưu SKU này" })).toHaveCount(
    3,
  );
  expect(state.writes).toHaveLength(0);
});

const description = (page: Page) =>
  page.locator("#product-info textarea[name=description]");
const altText = (page: Page) =>
  page.locator("#product-gallery").getByLabel("Mô tả ảnh").first();

async function saveInfo(page: Page) {
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  await expect(
    page.getByText("Thông tin sản phẩm: Đã lưu.", { exact: true }),
  ).toBeVisible();
}

async function saveGallery(page: Page) {
  await page
    .getByRole("button", { name: "Lưu thư viện ảnh", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect(
    page.getByText("Thư viện ảnh: Đã lưu.", { exact: true }),
  ).toBeVisible();
}

// Read the isolated fixture server through its GET API, not through form state.
async function persisted(page: Page): Promise<typeof product> {
  return page.evaluate(async () => {
    const response = await fetch("/api/v1/admin/products/p-1", {
      cache: "no-store",
    });
    if (!response.ok)
      throw new Error("Product read failed: " + response.status);
    return response.json();
  });
}

for (const infoFirst of [true, false]) {
  test(`P1: ${infoFirst ? "information then gallery" : "gallery then information"} retains the other draft and uses the latest version`, async ({
    page,
  }, testInfo) => {
    const state = await setup(page);
    const width = infoFirst ? 1440 : 390;
    const descriptionDraft = "Mô tả sản phẩm bản nháp P1";
    const imageDraft = "Mô tả ảnh bản nháp P1";
    await page.setViewportSize({ width, height: 850 });
    await page.goto(office + "/admin/products/p-1");
    await description(page).fill(descriptionDraft);
    await altText(page).fill(imageDraft);

    if (infoFirst) await saveInfo(page);
    else await saveGallery(page);
    await expect(description(page)).toHaveValue(descriptionDraft);
    await expect(altText(page)).toHaveValue(imageDraft);
    const first = await persisted(page);
    expect(first.version).toBe(2);
    expect(first.description).toBe(
      infoFirst ? descriptionDraft : product.description,
    );
    expect(first.images[0].alt_text).toBe(
      infoFirst ? product.images[0].alt_text : imageDraft,
    );
    expect(state.writes).toHaveLength(1);
    expect(state.writes[0]).toMatchObject({
      method: infoFirst ? "PATCH" : "PUT",
      body: { version: 1 },
    });

    const retained = infoFirst ? altText(page) : description(page);
    await retained.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const path = testInfo.outputPath(`P1-${width}-retained-draft.png`);
    await page.screenshot({ path, animations: "disabled" });
    await testInfo.attach("Retained draft", { path, contentType: "image/png" });

    if (infoFirst) await saveGallery(page);
    else await saveInfo(page);
    const final = await persisted(page);
    expect(final).toMatchObject({ version: 3, description: descriptionDraft });
    expect(final.images[0].alt_text).toBe(imageDraft);
    expect(state.writes).toHaveLength(2);
    expect(state.writes[1]).toMatchObject({
      method: infoFirst ? "PUT" : "PATCH",
      body: { version: 2 },
    });
    await expect(description(page)).toHaveValue(descriptionDraft);
    await expect(altText(page)).toHaveValue(imageDraft);
    await expect(
      page.getByText("Có thay đổi chưa lưu.", { exact: false }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.reload();
    await expect(description(page)).toHaveValue(descriptionDraft);
    await expect(altText(page)).toHaveValue(imageDraft);
  });
}

test("P1: saving one section does not clear another section's navigation guard", async ({
  page,
}) => {
  const state = await setup(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(office + "/admin/products/p-1");
  await description(page).fill("Thông tin đã lưu");
  await altText(page).fill("Ảnh chưa lưu");
  await saveInfo(page);

  // Both changing product and creating a product must respect the remaining dirty key.
  for (const target of [
    page.getByRole("link", { name: /Xe khác/ }),
    page.getByRole("button", { name: "Thêm sản phẩm", exact: true }),
  ]) {
    const prompt = page.waitForEvent("dialog");
    const click = target.click();
    const dialog = await prompt;
    expect(dialog.message()).toContain("Bỏ thay đổi chưa lưu?");
    await dialog.dismiss();
    await click;
    await expect(page).toHaveURL(office + "/admin/products/p-1");
    await expect(altText(page)).toHaveValue("Ảnh chưa lưu");
    await expect(
      page.getByText("Thư viện ảnh: Có thay đổi chưa lưu."),
    ).toBeVisible();
  }
  expect(state.writes).toHaveLength(1);
  await saveGallery(page);
  await page.getByRole("link", { name: /Xe khác/ }).click();
  await expect(page).toHaveURL(office + "/admin/products/p-2");
  expect(state.writes).toHaveLength(2);
});

test("product drafts survive cancelled stock and sidebar navigation", async ({ page }) => {
  const state = await setup(page);
  state.externalUpdate({ status: "ACTIVE" });
  await page.setViewportSize({ width: 1440, height: 900 });
  const productUrl = office + "/admin/products/p-1";
  await page.goto(productUrl);
  await description(page).fill("Bản nháp chưa gửi");
  await page.locator(".catalog-sku summary").filter({ hasText: "SKU-TEST" }).click();
  const stockLink = page.getByRole("link", { name: "Điều chỉnh kho", exact: true });
  for (const link of [
    page.getByRole("link", { name: "Tra cứu kho", exact: true }),
    stockLink,
    page.locator('nav a[href="/admin/orders"]'),
  ]) {
    const prompt = page.waitForEvent("dialog").then(async (dialog) => {
      await dialog.dismiss();
      return dialog.message();
    });
    await link.click();
    expect(await prompt).toBe("Bỏ thay đổi chưa lưu?");
    await expect(page).toHaveURL(productUrl);
    await expect(description(page)).toHaveValue("Bản nháp chưa gửi");
  }
  page.once("dialog", (dialog) => dialog.accept());
  await stockLink.click();
  await expect(page).toHaveURL(/\/admin\/inventory\?variant=v-1&sku=SKU-TEST/);
  expect(state.writes).toHaveLength(0);
});

test("publishing requires saving other product changes even when chosen first", async ({ page }) => {
  const state = await setup(page);
  await page.goto(office + "/admin/products/p-1");
  const action = page.locator('select[name="action"]');
  const submit = page.getByRole("button", { name: "Đổi trạng thái" });
  await action.selectOption("publish");
  await description(page).fill("Nội dung đã kiểm tra");
  await expect(action.locator('option[value="publish"]')).toBeDisabled();
  await expect(submit).toBeDisabled();
  await saveInfo(page);
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(page.getByRole("dialog")).toContainText("Xác nhận xuất bản Xe test");
  expect(state.writes.map((write) => write.method)).toEqual(["PATCH"]);
});

test("P1: 409 retains drafts, compares server values and blocks blind retry", async ({
  page,
}, testInfo) => {
  const state = await setup(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(office + "/admin/products/p-1");
  await description(page).fill("Mô tả cục bộ chưa lưu");
  await altText(page).fill("Ảnh cục bộ chưa lưu");
  // Another writer advances the version between loading and saving.
  state.externalUpdate({
    description: "Mô tả mới của người khác",
    model_name: "Model mới của người khác",
  });
  const failed = page.waitForResponse(
    (r) =>
      r.request().method() === "PATCH" &&
      r.url().endsWith("/admin/products/p-1"),
  );
  await page
    .getByRole("button", { name: "Lưu thông tin", exact: true })
    .click();
  expect((await failed).status()).toBe(409);
  const panel = page.locator(".catalog-draft-review");
  await expect(panel).toContainText("Mô tả mới của người khác");
  await expect(panel).toContainText("Model mới của người khác");
  await expect(description(page)).toHaveValue("Mô tả cục bộ chưa lưu");
  await expect(altText(page)).toHaveValue("Ảnh cục bộ chưa lưu");
  await expect(
    page.getByRole("button", { name: "Lưu thông tin", exact: true }),
  ).toBeDisabled();
  expect((await persisted(page)).description).toBe("Mô tả mới của người khác");
  expect(state.writes).toHaveLength(1);
  await panel.scrollIntoViewIfNeeded();
  const path = testInfo.outputPath("P1-409-comparison.png");
  await page.screenshot({ path, animations: "disabled" });
  await testInfo.attach("409 comparison", { path, contentType: "image/png" });

  // The gallery did not change externally: save it with the fresh product version.
  await saveGallery(page);
  expect(state.writes[1]).toMatchObject({
    method: "PUT",
    body: { version: 2 },
  });
  await expect(
    page.getByRole("button", { name: "Lưu thông tin", exact: true }),
  ).toBeDisabled();
  await expect(description(page)).toHaveValue("Mô tả cục bộ chưa lưu");
  // Explicitly discard only the conflicting section, not the other saved data.
  page.once("dialog", (dialog) => dialog.accept());
  await panel.getByRole("button", { name: "Bỏ bản nháp phần này" }).click();
  await expect(description(page)).toHaveValue("Mô tả mới của người khác");
  await expect(page.getByLabel("Dòng sản phẩm (model)")).toHaveValue(
    "Model mới của người khác",
  );
  await expect(altText(page)).toHaveValue("Ảnh cục bộ chưa lưu");
  expect(state.writes).toHaveLength(2);
  const final = await persisted(page);
  expect(final.description).toBe("Mô tả mới của người khác");
  expect(final.images[0].alt_text).toBe("Ảnh cục bộ chưa lưu");
  expect(final.version).toBe(3);
});

test("P1: clean info follows fresh server defaults; keep a conflicting gallery only after explicit review", async ({
  page,
}) => {
  const state = await setup(page);
  await page.goto(office + "/admin/products/p-1");
  await altText(page).fill("Ảnh bản nháp của mình");
  state.externalUpdate({
    description: "Mô tả từ máy chủ",
    model_name: "Model từ máy chủ",
    images: [{ ...product.images[0], alt_text: "Ảnh đã đổi ở máy chủ" }],
  });
  await page
    .getByRole("button", { name: "Lưu thư viện ảnh", exact: true })
    .click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  const panel = page.locator(".catalog-draft-review");
  await expect(panel).toContainText("Ảnh đã đổi ở máy chủ");
  await expect(description(page)).toHaveValue("Mô tả từ máy chủ");
  await expect(page.getByLabel("Dòng sản phẩm (model)")).toHaveValue(
    "Model từ máy chủ",
  );
  await expect(altText(page)).toHaveValue("Ảnh bản nháp của mình");
  await expect(
    page.getByRole("button", { name: "Lưu thư viện ảnh", exact: true }),
  ).toBeDisabled();
  expect((await persisted(page)).images[0].alt_text).toBe(
    "Ảnh đã đổi ở máy chủ",
  );
  expect(state.writes).toHaveLength(1);
  page.once("dialog", (dialog) => dialog.accept());
  await panel
    .getByRole("button", { name: "Giữ bản nháp sau đối chiếu" })
    .click();
  await saveGallery(page);
  expect(state.writes[1]).toMatchObject({
    method: "PUT",
    body: { version: 2 },
  });
  const final = await persisted(page);
  expect(final.images[0].alt_text).toBe("Ảnh bản nháp của mình");
  expect(final.description).toBe("Mô tả từ máy chủ");
});

test("P1: SKU and new SKU drafts survive other saves independently", async ({
  page,
}) => {
  const state = await setup(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(office + "/admin/products/p-1");
  await page.locator("summary").filter({ hasText: "SKU-TEST" }).click();
  const sku = page.locator("details.catalog-sku").first();
  await sku.getByLabel("Giá niêm yết (VND)").fill("150000");
  await page.locator("summary").filter({ hasText: "Thêm SKU" }).click();
  const newSku = page
    .locator("details.catalog-sku")
    .filter({ has: page.locator("summary").filter({ hasText: "Thêm SKU" }) });
  await newSku.getByLabel("Mã SKU").fill("SKU-BAN-NHAP");
  await newSku.getByLabel("Giá niêm yết (VND)").fill("160000");
  await altText(page).fill("Ảnh đã đổi");
  await saveGallery(page);
  await expect(sku.getByLabel("Giá niêm yết (VND)")).toHaveValue("150000");
  await expect(newSku.getByLabel("Mã SKU")).toHaveValue("SKU-BAN-NHAP");
  await sku.getByRole("button", { name: "Lưu SKU", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect(
    page.getByText("SKU SKU-TEST: Đã lưu.", { exact: true }),
  ).toBeVisible();
  await expect(newSku.getByLabel("Mã SKU")).toHaveValue("SKU-BAN-NHAP");
  expect((await persisted(page)).variants[0]).toMatchObject({
    list_price: 150000,
    version: 2,
    on_hand: 5,
  });
  expect(state.writes).toHaveLength(2);
  const prompt = page.waitForEvent("dialog");
  const click = page.getByRole("link", { name: /Xe khác/ }).click();
  const dialog = await prompt;
  expect(dialog.message()).toContain("Bỏ thay đổi chưa lưu?");
  await dialog.dismiss();
  await click;
  await expect(newSku.getByLabel("Mã SKU")).toHaveValue("SKU-BAN-NHAP");
});

test("P1: saving a matrix row leaves the other row and its dirty key intact", async ({
  page,
}) => {
  const state = await setup(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(office + "/admin/products/p-1");
  const matrix = page
    .locator("details.catalog-sku")
    .filter({
      has: page.locator("summary").filter({ hasText: "Tạo nhiều tổ hợp SKU" }),
    });
  await matrix.locator("summary").click();
  await matrix.getByLabel("Danh sách màu").fill("Xanh, Trắng");
  await matrix.getByLabel("Danh sách cỡ").fill("S");
  await matrix.getByRole("button", { name: "Tạo tổ hợp", exact: true }).click();
  const first = matrix.locator(".catalog-gallery-row").nth(0);
  const second = matrix.locator(".catalog-gallery-row").nth(1);
  await first.getByLabel("Mã SKU").fill("SKU-XANH");
  await first.getByLabel("Giá niêm yết (VND)").fill("135000");
  await second.getByLabel("Mã SKU").fill("SKU-TRANG");
  await second.getByLabel("Giá niêm yết (VND)").fill("145000");
  await first.getByRole("button", { name: "Lưu SKU này" }).click();
  await expect(
    first.getByText("Đã có SKU SKU-XANH.", { exact: false }),
  ).toBeVisible();
  await expect(second.getByLabel("Mã SKU")).toHaveValue("SKU-TRANG");
  await expect(second.getByLabel("Giá niêm yết (VND)")).toHaveValue("145000");
  expect((await persisted(page)).variants.map((v) => v.sku)).toEqual([
    "SKU-TEST",
    "SKU-XANH",
  ]);
  const prompt = page.waitForEvent("dialog");
  const click = page.getByRole("link", { name: /Xe khác/ }).click();
  const dialog = await prompt;
  expect(dialog.message()).toContain("Bỏ thay đổi chưa lưu?");
  await dialog.dismiss();
  await click;
  await expect(second.getByLabel("Mã SKU")).toHaveValue("SKU-TRANG");
  await second.getByRole("button", { name: "Lưu SKU này" }).click();
  await expect(
    second.getByText("Đã có SKU SKU-TRANG.", { exact: false }),
  ).toBeVisible();
  expect((await persisted(page)).variants.map((v) => v.sku)).toEqual([
    "SKU-TEST",
    "SKU-XANH",
    "SKU-TRANG",
  ]);
  expect(state.writes).toHaveLength(2);
  await page.getByRole("link", { name: /Xe khác/ }).click();
  await expect(page).toHaveURL(office + "/admin/products/p-2");
});
