import { expect, test, type Page } from "@playwright/test";
import { customer, mockShop, shop, type Shop } from "../fixtures/shopApi";

// Giỏ theo tài khoản (nhiệm vụ 04), chạy ở chế độ API.
const guestCart = (page: Page, lines: object[]) =>
  page.addInitScript((value) => {
    // Chỉ nạp một lần, để tải lại trang không hồi sinh giỏ vãng lai.
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("veloaxis.cart", value);
  }, JSON.stringify(lines));

const badge = (page: Page, count: number) =>
  expect(page.getByRole("button", { name: `Giỏ hàng, ${count} sản phẩm` })).toBeVisible();
const drawer = (page: Page) => page.getByRole("dialog", { name: "Giỏ hàng" });

async function openCart(page: Page) {
  await page.getByRole("button", { name: /^Giỏ hàng, \d+ sản phẩm$/ }).click();
  await expect(drawer(page)).toBeVisible();
}

const line = (variant_id: string, quantity: number, selected = true) => ({ variant_id, quantity, selected });

function seed(state: Shop, id: string, items: ReturnType<typeof line>[]) {
  state.carts[id] = { version: 3, items };
}

test("đăng xuất rồi đăng nhập tài khoản khác không thấy hàng của người trước", async ({ page }) => {
  const state = await mockShop(page, "khach-a");
  seed(state, "khach-a", [line("sku-1", 2)]);
  await page.goto(shop + "/account");
  await badge(page, 2);
  await page.getByRole("button", { name: "Đăng xuất" }).first().click();
  await badge(page, 0);
  state.user = customer("khach-b");
  await page.goto(shop + "/");
  await badge(page, 0);
  await openCart(page);
  await expect(drawer(page)).toContainText("Giỏ hàng đang trống");
});

test("gộp giỏ vãng lai một lần, giữ số lớn hơn và lựa chọn trên máy chủ", async ({ page }) => {
  const state = await mockShop(page);
  seed(state, "khach-a", [line("sku-1", 3, false)]);
  state.soldOut.add("sku-3");
  await guestCart(page, [line("sku-1", 2), line("sku-2", 1), line("sku-3", 1)]);
  await page.goto(shop + "/");
  await badge(page, 4);
  await openCart(page);
  expect(state.called("POST", "/me/cart/merge")).toHaveLength(1);
  await expect(drawer(page).getByRole("checkbox", { name: "Chọn Sản phẩm sku-1" })).not.toBeChecked();
  await expect(drawer(page)).toContainText("Chưa đồng bộ");
  await expect(drawer(page)).toContainText("Không đủ hàng");
  expect(await page.evaluate(() => localStorage.getItem("veloaxis.cart"))).toBe("[]");
  // Phần bị từ chối ở lại với đúng tài khoản, không sang người tiếp theo.
  state.user = customer("khach-b");
  await page.reload();
  await badge(page, 0);
  await openCart(page);
  await expect(drawer(page)).not.toContainText("Chưa đồng bộ");
  expect(state.called("POST", "/me/cart/merge")).toHaveLength(1);
});

test("mất phản hồi khi gộp thì đọc lại giỏ trước, không nhân đôi và không lộ sang tài khoản khác", async ({ page }) => {
  const state = await mockShop(page);
  let lost = true;
  state.intercept = (_method, path) => {
    if (path !== "/me/cart/merge" || !lost) return undefined;
    lost = false;
    return { abort: true };
  };
  await guestCart(page, [line("sku-2", 2)]);
  await page.goto(shop + "/");
  await expect.poll(() => state.carts["khach-a"]?.items.length).toBe(1);
  state.user = customer("khach-b");
  await page.reload();
  await badge(page, 0);
  expect(state.carts["khach-b"]?.items ?? []).toHaveLength(0);
  state.user = customer("khach-a");
  await page.reload();
  await badge(page, 2);
  expect(state.called("POST", "/me/cart/merge")).toHaveLength(1);
});

test("đổi số lượng, bỏ chọn, xóa dòng và xóa hết đều ghi lên máy chủ", async ({ page }) => {
  const state = await mockShop(page);
  seed(state, "khach-a", [line("sku-1", 1), line("sku-2", 1)]);
  await page.goto(shop + "/");
  await badge(page, 2);
  await openCart(page);
  await drawer(page).getByRole("button", { name: "Tăng số lượng Sản phẩm sku-1" }).click();
  await badge(page, 3);
  await drawer(page).getByRole("checkbox", { name: "Chọn Sản phẩm sku-2" }).uncheck();
  await expect(drawer(page).locator(".cart-totals")).toContainText("2.900.000");
  const all = drawer(page).getByRole("checkbox", { name: /Chọn tất cả/ });
  await all.check();
  await expect(drawer(page).locator(".cart-totals")).toContainText("3.400.000");
  await all.uncheck();
  await expect(drawer(page).locator(".cart-totals")).toContainText(/(^|\D)0\s*₫/);
  await drawer(page).getByRole("button", { name: "Xóa Sản phẩm sku-2" }).click();
  await badge(page, 2);
  expect(state.carts["khach-a"].items).toEqual([line("sku-1", 2, false)]);
  await drawer(page).getByRole("button", { name: "Xóa toàn bộ" }).click();
  await badge(page, 0);
  expect(state.called("DELETE", "/me/cart")).toHaveLength(1);
  expect(state.called("PATCH", "/me/cart/items/sku-1")[0].version).toBe("3");
});

test("hai tab sửa cùng lúc: báo xung đột và lấy giỏ mới nhất", async ({ page }) => {
  const state = await mockShop(page);
  seed(state, "khach-a", [line("sku-1", 1)]);
  await page.goto(shop + "/");
  await badge(page, 1);
  await openCart(page);
  // Tab khác vừa đổi giỏ.
  state.carts["khach-a"] = { version: 9, items: [line("sku-1", 5)] };
  await drawer(page).getByRole("button", { name: "Tăng số lượng Sản phẩm sku-1" }).click();
  await expect(drawer(page).getByRole("alert")).toContainText("thay đổi ở nơi khác");
  await badge(page, 5);
});

test("thêm hàng bị từ chối thì báo đúng lý do", async ({ page }) => {
  const state = await mockShop(page);
  seed(state, "khach-a", [line("sku-1", 1)]);
  await page.goto(shop + "/");
  await badge(page, 1);
  state.intercept = (method, path) =>
    method === "PATCH" && path === "/me/cart/items/sku-1"
      ? { status: 409, json: { code: "OUT_OF_STOCK", message: "Hết hàng rồi" } }
      : undefined;
  await openCart(page);
  await drawer(page).getByRole("button", { name: "Tăng số lượng Sản phẩm sku-1" }).click();
  await expect(drawer(page).getByRole("alert")).toContainText("Không đủ hàng");
  await badge(page, 1);
});

test("đặt từ giỏ gửi cart_version, chỉ dòng đã mua rời giỏ", async ({ page }) => {
  const state = await mockShop(page);
  seed(state, "khach-a", [line("sku-1", 1), line("sku-2", 2, false)]);
  await page.goto(shop + "/checkout");
  await page.getByRole("radio", { name: /COD/ }).check();
  await page.locator("button[form=checkout-form]").click();
  await expect(page).toHaveURL(/checkout\/result\//);
  expect(state.called("POST", "/checkout/quote").at(-1)!.body!.cart_version).toBe(3);
  expect(state.called("POST", "/orders")[0].body!.cart_version).toBe(3);
  await badge(page, 2);
});

test("Mua ngay không gửi cart_version và giữ nguyên giỏ", async ({ page }) => {
  const state = await mockShop(page);
  seed(state, "khach-a", [line("sku-2", 2)]);
  await page.goto(shop + "/checkout?variant_id=sku-1&quantity=1");
  await page.getByRole("radio", { name: /COD/ }).check();
  await page.locator("button[form=checkout-form]").click();
  await expect(page).toHaveURL(/checkout\/result\//);
  expect(state.called("POST", "/orders")[0].body).not.toHaveProperty("cart_version");
  await badge(page, 2);
});

for (const code of ["CART_VERSION_CONFLICT", "CART_SELECTION_CHANGED"])
  test(`${code} khi đặt: tải lại giỏ, báo thay đổi và chờ xác nhận`, async ({ page }) => {
    const state = await mockShop(page);
    seed(state, "khach-a", [line("sku-1", 1)]);
    let once = true;
    state.intercept = (method, path) => {
      if (method !== "POST" || path !== "/orders" || !once) return undefined;
      once = false;
      state.carts["khach-a"] = { version: 8, items: [line("sku-1", 2)] };
      return { status: 409, json: { code, message: "Giỏ đã đổi" } };
    };
    await page.goto(shop + "/checkout");
    await page.getByRole("radio", { name: /COD/ }).check();
    await page.locator("button[form=checkout-form]").click();
    await expect(page.getByRole("alert")).toContainText("Giỏ hàng đã thay đổi");
    const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
    await expect(summary).toContainText("2.900.000");
    expect(state.called("POST", "/orders")).toHaveLength(1);
    await page.locator("button[form=checkout-form]").click();
    await expect(page).toHaveURL(/checkout\/result\//);
    expect(state.called("POST", "/orders")[1].body!.cart_version).toBe(8);
  });

test("lần tải giỏ đầu bị lỗi: giỏ tạm vẫn gắn với tài khoản đó, không sang người sau", async ({ page }) => {
  const state = await mockShop(page);
  state.intercept = (_method, path) =>
    path === "/me/cart" && state.user?.id === "khach-a" ? { status: 503, json: { message: "Tạm lỗi" } } : undefined;
  await guestCart(page, [line("sku-2", 2)]);
  await page.goto(shop + "/");
  await expect.poll(() => state.called("GET", "/me/cart").length).toBeGreaterThan(0);
  await openCart(page);
  await expect(drawer(page)).toContainText("Chưa tải được giỏ hàng");
  state.user = customer("khach-b");
  await page.reload();
  await openCart(page);
  await expect(drawer(page)).toContainText("Giỏ hàng đang trống");
  expect(state.called("POST", "/me/cart/merge")).toHaveLength(0);
});

test("đang gộp giỏ ở checkout thì chờ, không báo chưa chọn sản phẩm", async ({ page }) => {
  const state = await mockShop(page);
  let release = () => {};
  state.intercept = async (_method, path) => {
    if (path !== "/me/cart/merge") return undefined;
    await new Promise<void>((resolve) => (release = resolve));
    return undefined;
  };
  await guestCart(page, [line("sku-1", 1)]);
  await page.goto(shop + "/checkout");
  await expect.poll(() => state.called("POST", "/me/cart/merge").length).toBe(1);
  await expect(page.getByRole("heading", { name: "Chưa chọn sản phẩm" })).toHaveCount(0);
  release();
  await expect(page.getByRole("region", { name: "Đơn hàng của bạn" })).toContainText("1.450.000");
});

for (const width of [320, 390])
  test(`giỏ ${width}px: tăng lên 2 đọc trọn 2.900.000 ₫, bỏ chọn hết thì tạm tính về 0`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const state = await mockShop(page);
    seed(state, "khach-a", [line("sku-1", 1)]);
    await page.goto(shop + "/");
    await badge(page, 1);
    await openCart(page);
    await drawer(page).getByRole("button", { name: /^Tăng số lượng/ }).click();
    const total = drawer(page).locator(".cart-line-total");
    await expect(total).toHaveText(/2\.900\.000\s*₫/);
    await expect(total).toBeInViewport({ ratio: 0.99 });
    expect(await total.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await drawer(page).getByRole("checkbox", { name: /Chọn tất cả/ }).uncheck();
    await expect(drawer(page).locator(".cart-panel")).toContainText(/Tạm tính[^₫]*\b0\s*₫/);
    await page.keyboard.press("Escape");
    await expect(drawer(page)).toBeHidden();
    await expect(page.getByRole("button", { name: /^Giỏ hàng, / })).toBeFocused();
  });
