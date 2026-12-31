import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/checkoutAuth";

const drawer = (page: Page) => page.getByRole("dialog", { name: "Giỏ hàng" });
const cartButton = (page: Page) => page.getByRole("button", { name: /^Giỏ hàng/ });
const orders = (page: Page) =>
  page.evaluate(
    () => JSON.parse(sessionStorage.getItem("veloaxis.orders") ?? '{"orders":[]}').orders,
  );

async function addToCart(page: Page, slug: string, variant: string) {
  await page.goto(`/products/${slug}?variant_id=${variant}`);
  await page.getByRole("button", { name: "Thêm vào giỏ" }).click();
  await expect(drawer(page)).toBeVisible();
  await drawer(page).getByRole("button", { name: "Đóng giỏ hàng" }).click();
}

async function signIn(page: Page) {
  await page.getByLabel("Tên đăng nhập").fill("demo");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("VeloAxis123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

async function checkoutCart(page: Page) {
  await cartButton(page).click();
  await drawer(page).getByRole("link", { name: "Tiến hành đặt hàng" }).click();
}

test("cart adds variants, changes quantity, removes and survives reload", async ({ page }) => {
  await addToCart(page, "veloaxis-r1", "r1-green-m");
  await addToCart(page, "binh-nuoc-flow", "bottle-default");
  await expect(cartButton(page)).toContainText("2");
  await page.reload();
  await cartButton(page).click();
  const cart = drawer(page);
  await expect(cart).toContainText("Xanh · M");
  await expect(cart).toContainText("180.000 ₫ / sản phẩm");
  await expect(cart).toContainText("Phí giao hàng");
  await cart.getByRole("button", { name: "Tăng số lượng Bình nước Flow" }).click();
  await expect(cart).toContainText("360.000");
  await expect(cart).toContainText("21.260.000");
  await cart.getByRole("button", { name: "Giảm số lượng Bình nước Flow" }).click();
  await expect(cart).toContainText("21.080.000");
  await cart.getByRole("button", { name: "Xóa Bình nước Flow" }).click();
  await expect(cartButton(page)).toContainText("1");
  await expect(cart).not.toContainText("Bình nước Flow");
});

test("cart quantity cannot exceed stock", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("veloaxis.cart", '[{"variant_id":"bottle-default","quantity":10}]'),
  );
  await page.reload();
  await cartButton(page).click();
  await expect(
    drawer(page).getByRole("button", { name: "Tăng số lượng Bình nước Flow" }),
  ).toBeDisabled();
});

test("ordering from the cart takes every line and empties it", async ({ page }) => {
  await addToCart(page, "veloaxis-r1", "r1-green-m");
  await addToCart(page, "binh-nuoc-flow", "bottle-default");
  await checkoutCart(page);
  await signIn(page);
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("VeloAxis R1");
  await expect(summary).toContainText("Bình nước Flow");
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page.getByRole("heading", { name: "Thanh toán mô phỏng" })).toBeVisible();
  expect((await orders(page))[0].items).toHaveLength(2);
  await expect(cartButton(page)).toContainText("0");
});

test("buy now leaves the cart alone", async ({ page }) => {
  await addToCart(page, "binh-nuoc-flow", "bottle-default");
  await page.goto("/checkout?variant_id=r1-green-m&quantity=1");
  await signIn(page);
  await expect(page.getByRole("region", { name: "Đơn hàng của bạn" })).not.toContainText(
    "Bình nước Flow",
  );
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page).toHaveURL(/mock-payment/);
  await expect(cartButton(page)).toContainText("1");
});

test("COD places the order without the payment page", async ({ page }) => {
  await page.goto("/checkout?variant_id=r1-green-m&quantity=1");
  await signIn(page);
  await expect(page.getByRole("radio", { name: /Stripe/ })).toBeChecked();
  await page.getByRole("radio", { name: /COD/ }).check();
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page.getByRole("heading", { name: "Đặt hàng thành công" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Thanh toán lại" })).toHaveCount(0);
  expect((await orders(page))[0]).toMatchObject({ payment_method: "cod", status: "CONFIRMED" });
});

test("address can be changed or added for this order; cancel keeps it", async ({ page }) => {
  await page.goto("/checkout?variant_id=r1-green-m&quantity=1");
  await signIn(page);
  const delivery = page.getByTestId("delivery-address");
  await expect(delivery).toContainText("1 Bạch Đằng, Hải Châu, Đà Nẵng");
  const picker = page.getByRole("dialog", { name: "Chọn địa chỉ nhận hàng" });
  await page.getByRole("button", { name: "Đổi", exact: true }).click();
  await picker.getByRole("button", { name: "Đóng" }).click();
  await expect(delivery).toContainText("1 Bạch Đằng");

  await page.getByRole("button", { name: "Đổi", exact: true }).click();
  await picker.getByRole("button", { name: "Thêm địa chỉ" }).click();
  const form = page.getByRole("dialog", { name: "Thêm địa chỉ" });
  await form.getByLabel("Số nhà, đường").fill("25 Lê Duẩn");
  await form.getByLabel("Tỉnh/Thành phố", {exact:true}).fill("da nang");
  await form.getByLabel("Tỉnh/Thành phố", {exact:true}).press("ArrowDown");
  await form.getByLabel("Tỉnh/Thành phố", {exact:true}).press("Enter");
  await form.getByLabel("Phường/Xã", {exact:true}).fill("hoa cuong");
  await form.getByLabel("Phường/Xã", {exact:true}).press("ArrowDown");
  await form.getByLabel("Phường/Xã", {exact:true}).press("Enter");
  await form.getByRole("button", { name: "Lưu địa chỉ" }).click();
  await expect(form).not.toBeVisible();
  await expect(delivery).toContainText("25 Lê Duẩn, Hòa Cường");

  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page).toHaveURL(/mock-payment/);
  expect((await orders(page))[0].shipping_address.street_address).toBe("25 Lê Duẩn");
});

test("an account without an address cannot order yet", async ({ page, checkoutAuth }) => {
  checkoutAuth.clearAddresses();
  await page.goto("/checkout?variant_id=r1-green-m&quantity=1");
  await signIn(page);
  await expect(page.getByRole("button", { name: "Thêm địa chỉ" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Xác nhận đặt hàng" })).toBeDisabled();
});

test("cart and checkout fit 390px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const width = () => page.evaluate(() => document.documentElement.scrollWidth);
  await addToCart(page, "veloaxis-r1", "r1-green-m");
  expect(await width()).toBeLessThanOrEqual(390);
  await checkoutCart(page);
  await signIn(page);
  await expect(page.getByTestId("delivery-address")).toBeVisible();
  expect(await width()).toBeLessThanOrEqual(390);
});

async function openCartCheckout(page: Page, url = "/checkout") {
  await addToCart(page, "binh-nuoc-flow", "bottle-default");
  await page.goto(url);
  await signIn(page);
  await expect(page.getByRole("region", { name: "Đơn hàng của bạn" })).toContainText("× 1");
}

const addOneFromDrawer = async (page: Page) => {
  await cartButton(page).click();
  await drawer(page).getByRole("button", { name: "Tăng số lượng Bình nước Flow" }).click();
  await drawer(page).getByRole("link", { name: "Tiến hành đặt hàng" }).click();
};

test("editing the cart on the checkout page updates the order", async ({ page }) => {
  await openCartCheckout(page);
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await addOneFromDrawer(page);
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("× 2");
  await expect(summary).toContainText("360.000");
  await expect(page.getByLabel("Số điện thoại")).toHaveValue("0901234567");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page).toHaveURL(/mock-payment/);
  expect((await orders(page))[0].items[0].quantity).toBe(2);
  await expect(cartButton(page)).toContainText("0");
});

test("a created cart order stays on screen until checkout is opened again", async ({ page }) => {
  await openCartCheckout(page, "/checkout?mock=redirect_error");
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page.getByRole("alert")).toContainText("Đơn đã được tạo");
  await expect(page.getByRole("region", { name: "Đơn hàng của bạn" })).toContainText("× 1");
  await expect(cartButton(page)).toContainText("0");
});

for (const width of [320, 390]) {
  test(`ngăn giỏ ở ${width}px đọc trọn giá, tách nút xóa và trả tiêu điểm`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await addToCart(page, "veloaxis-r1", "r1-green-m");
    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    const opener = page.getByRole("button", { name: /^Giỏ hàng, / });
    await opener.click();
    await drawer.getByRole("button", { name: /Tăng số lượng/ }).click();
    const total = drawer.locator(".cart-line-total");
    const remove = drawer.getByRole("button", { name: /^Xóa (?!toàn)/ });
    await expect(total).toContainText("41.800.000");
    const panel = (await drawer.locator(".cart-panel").boundingBox())!;
    for (const item of [total, remove]) {
      const box = (await item.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(panel.x);
      expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width);
    }
    // Giá không bị cắt và nút xóa không nằm chung cụm tăng giảm.
    expect(await total.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBeTruthy();
    const info = (await drawer.locator(".cart-line-info").boundingBox())!;
    const price = (await total.boundingBox())!;
    expect(price.x).toBeGreaterThanOrEqual(info.x - 1);
    const quantity = (await drawer.locator(".quantity-control").boundingBox())!;
    const bin = (await remove.boundingBox())!;
    expect(bin.x - (quantity.x + quantity.width)).toBeGreaterThanOrEqual(16);
    await drawer.getByRole("checkbox", { name: /Chọn tất cả/ }).uncheck();
    await expect(drawer.locator(".cart-totals")).toContainText(/(^|\D)0\s*₫/);
    await page.keyboard.press("Escape");
    await expect(drawer).toBeHidden();
    await expect(opener).toBeFocused();
  });
}

test("giỏ trống ưu tiên một lối quay lại mua sắm và Esc trả tiêu điểm", async ({ page }) => {
  await page.goto("/");
  const open = page.getByRole("button", { name: /^Giỏ hàng, 0 sản phẩm$/ });
  await open.focus();
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
  await expect(drawer.getByRole("button", { name: "Tiếp tục mua sắm" })).toHaveClass(/primary/);
  await expect(drawer.getByRole("button", { name: "Xóa toàn bộ" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
});

test.describe("thao tác chạm (giả lập Chromium)", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("chạm để thêm, tăng số lượng, xóa và đóng giỏ", async ({ page }) => {
    await page.goto("/products/veloaxis-r1?variant_id=r1-green-m");
    await page.getByRole("button", { name: "Thêm vào giỏ" }).tap();
    const drawer = page.getByRole("dialog", { name: "Giỏ hàng" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("button", { name: /^Tăng/ }).tap();
    await expect(drawer).toContainText("41.800.000");
    await drawer.getByRole("button", { name: /^Xóa (?!toàn)/ }).tap();
    await expect(drawer).toContainText("Giỏ hàng đang trống");
  });
});
