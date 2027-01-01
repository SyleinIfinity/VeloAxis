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
      return route.fulfill({ json: pagination([model]) });
    if (path === api + "/admin/products/" + model.id && method === "GET")
      return route.fulfill({ json: model });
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
      if (path === api + "/admin/products/" + model.id + "/variants") {
        const v = {
          ...variant,
          ...body,
          id: "v-new",
          version: 1,
          option_key: "DEFAULT",
        };
        model = {
          ...model,
          variants: [...model.variants, v],
          sku_count: model.variants.length + 1,
        };
        return route.fulfill({ status: 201, json: v });
      }
      if (path === api + "/admin/variants/v-1") {
        const v = { ...model.variants[0], ...body, version: 2 };
        model = { ...model, variants: [v] };
        return route.fulfill({ json: v });
      }
      if (path === api + "/admin/products/" + model.id + "/images") {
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
