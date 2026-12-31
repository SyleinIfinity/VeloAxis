import { expect, test } from "@playwright/test";
import { mockShop, shop, customer } from "../fixtures/shopApi";
test("temporary account failure preserves the wallet URL until retry", async ({
  page,
}) => {
  const state = await mockShop(page);
  state.intercept = (_, path) =>
    path === "/me" ? { status: 503, json: {} } : undefined;
  await page.goto(shop + "/account/vouchers");
  await expect(page.getByText(/Chưa xác minh được phiên/)).toBeVisible();
  await expect(page).toHaveURL(shop + "/account/vouchers");
  expect(state.called("GET", "/me/vouchers")).toHaveLength(0);
  state.intercept = () => undefined;
  await page.getByText("Thử lại", { exact: true }).click();
  await expect
    .poll(() => state.called("GET", "/me/vouchers").length)
    .toBeGreaterThan(0);
  state.user = customer("B");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(page.locator(".header-account")).toHaveAccessibleName(/Khách B/);
});

const variant = (id: string, size: string, volume: string) => ({
  id,
  sku: "SKU-" + id,
  color: "Đen",
  size,
  option_values: { volume },
  list_price: 10000000,
  image: "/" + id + ".jpg",
  public_release_ids: id === "sku-1" ? ["promo"] : [],
  in_stock: true,
});
const product = {
  id: "bag",
  slug: "bag",
  name: "Túi thử nghiệm",
  kind: "ACCESSORY",
  category: "bags",
  category_name: "Túi",
  product_code: "SP-BAG",
  variants: [
    variant("sku-1", "L", "2L"),
    variant("sku-2", "M", "1L"),
    variant("sku-3", "M", "1.5L"),
  ],
  matched_variant_ids: ["sku-1"],
  has_voucher: true,
};
const listing = (visible: boolean) => ({
  items: visible ? [product] : [],
  page: 1,
  pages: 1,
  total: visible ? 1 : 0,
});
test("private release waits for the owner, matches one SKU and clears on back after logout", async ({
  page,
}) => {
  const state = await mockShop(page, "A");
  let resolve!: () => void;
  const wait = new Promise<void>((done) => {
    resolve = done;
  });
  state.intercept = async (_, path) => {
    if (path === "/me") await wait;
    if (path === "/brands") return { status: 503, json: {} };
    if (path === "/products") return { json: listing(state.user?.id === "A") };
    if (path === "/products/bag")
      return { json: { ...product, images: [], specs: { volume: "0.5L" } } };
  };
  await page.goto(shop + "/products?release_id=promo&size=L&q=bag");
  await expect(page.getByText("Gỡ Cỡ L ×")).toBeVisible();
  expect(state.called("GET", "/products")).toHaveLength(0);
  resolve();
  const link = page.getByRole("link", { name: product.name, exact: true });
  await expect(link).toHaveAttribute("href", "/products/bag?variant_id=sku-1");
  await expect(page.getByText("Chưa tải được thương hiệu")).toBeVisible();
  await page.getByText("Gỡ Cỡ L ×").click();
  await expect(page).toHaveURL(/release_id=promo&q=bag/);
  await link.click();
  await expect(page.getByText("SKU · SKU-sku-1")).toBeVisible();
  await expect(page.getByText("Có voucher", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "M", exact: true }).click();
  await expect(page.getByText("Có voucher", { exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mua ngay" })).toBeDisabled();
  await page.getByRole("button", { name: /SKU-sku-3/ }).click();
  await expect(page).toHaveURL(/variant_id=sku-3/);
  await expect(page.locator(".detail-specs")).toContainText("1.5L");
  await page.getByRole("spinbutton").fill("2");
  await page.getByRole("button", { name: "Mua ngay" }).click();
  await expect(page).toHaveURL(/checkout\?variant_id=sku-3&quantity=2/);
  await page.goBack();
  await page.goBack();
  await expect(link).toBeVisible();
  await page.locator(".header-account").click();
  await page.locator(".quick-links").getByText("Hồ sơ").click();
  await page.locator(".account-menu").getByText("Đăng xuất").click();
  await expect(page).toHaveURL(/login/);
  await page.goBack();
  await expect(page.getByText(/Đợt ưu đãi đã kết thúc/)).toBeVisible();
  await expect(link).toHaveCount(0);
});

test("delayed auth queues one addition, header focus and same-owner chat survive", async ({
  page,
}) => {
  const state = await mockShop(page, "A");
  let resolve!: () => void;
  const wait = new Promise<void>((done) => {
    resolve = done;
  });
  state.intercept = async (_, path) => {
    if (path === "/me") await wait;
    if (path === "/products") return { json: listing(true) };
    if (path === "/me/notifications")
      return { json: { items: [], page: 1, total: 0, page_size: 20 } };
  };
  await page.goto(shop + "/products");
  await page.locator(".quick-add").click();
  expect(state.called("POST", "/me/cart/items")).toHaveLength(0);
  resolve();
  await expect
    .poll(() => state.called("POST", "/me/cart/items").length)
    .toBe(1);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Chat với/ }).click();
  const input = page.getByLabel("Câu hỏi cho AI");
  await input.fill("Giữ bản nháp");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /Chat với/ })).toBeFocused();
  const bell = page.locator(".notification-button");
  await bell.click();
  await page.keyboard.press("Escape");
  await expect(bell).toBeFocused();
  await page.locator(".header-account").hover();
  await page.locator(".quick-links").getByText("Sổ địa chỉ").click();
  await expect(page).toHaveURL(/account\/address/);
  await page.getByRole("button", { name: /Chat với/ }).click();
  await expect(input).toHaveValue("Giữ bản nháp");
  expect(state.called("POST", "/me/cart/items")).toHaveLength(1);
});

test("avatar preview, upload failure, replacement and removal stay in sync", async ({
  page,
}) => {
  const state = await mockShop(page, "A");
  const changes: unknown[] = [];
  let uploads = 0;
  state.intercept = (method, path, body) => {
    if (method !== "PATCH" || path !== "/me/avatar") return;
    changes.push(body);
    return {
      json: {
        ...customer("A"),
        avatar_url: body?.asset_id ? "/test-avatar.png" : null,
      },
    };
  };
  await page.route("**/api/v1/media", async (route) => {
    expect(route.request().postDataBuffer()?.toString()).toContain("AVATAR");
    await route.fulfill(
      ++uploads === 1 ? { status: 503, json: {} } : { json: { id: "photo" } },
    );
  });
  await page.goto(shop + "/account");
  const file = page.locator(".avatar-editor input");
  const header = page.locator(".header-account img");
  await expect(
    page.getByRole("button", { name: "Đổi ảnh đại diện" }),
  ).toBeVisible();
  await file.setInputFiles({
    name: "large.png",
    mimeType: "image/png",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(page.getByText(/tối đa 5 MiB/)).toBeVisible();
  for (const ext of ["jpeg", "webp", "png"]) {
    const mimeType = "image/" + ext;
    const data = await page.evaluate(
      (type) => document.createElement("canvas").toDataURL(type),
      mimeType,
    );
    await file.setInputFiles({
      name: "test." + ext,
      mimeType,
      buffer: Buffer.from(data.split(",")[1], "base64"),
    });
    await expect(page.getByAltText("Xem trước ảnh đại diện")).toBeVisible();
    if (ext !== "png") await page.getByText("Hủy ảnh").click();
  }
  expect(uploads).toBe(0);
  const confirm = page.getByText("Xác nhận thay ảnh");
  await confirm.click();
  await expect(page.getByText("Tải ảnh thất bại.")).toBeVisible();
  await expect(header).toHaveCount(0);
  await confirm.click();
  await expect(header).toHaveAttribute("src", "/test-avatar.png");
  await page.getByText("Gỡ ảnh").click();
  await expect(header).toHaveCount(0);
  expect(changes).toEqual([{ asset_id: "photo" }, { asset_id: null }]);
});
