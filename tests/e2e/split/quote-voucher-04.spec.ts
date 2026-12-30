import { expect, test, type Page } from "@playwright/test";
import { mockShop, prices, shop, walletPage, type Json, type Shop } from "../fixtures/shopApi";

// Báo giá và voucher (nhiệm vụ 04), chế độ API.
const voucher = (id: string, title: string) => ({
  id,
  voucher_code: id.toUpperCase(),
  release_id: "release-1",
  title,
  channel: "PUBLIC",
  status: "AVAILABLE",
  starts_at: "2026-01-01T00:00:00Z",
  expires_at: "2031-01-01T00:00:00Z",
  order_id: null,
  rule: { discount_type: "FIXED", discount_value: 100_000, min_spend_amount: 0, max_discount_amount: null },
  scope: { scope_type: "ALL", scope_ids: [], items: [] },
});

function wallet(page: number) {
  const items = page === 1 ? Array.from({ length: 100 }, (_, i) => voucher(`v${i}`, `Mã ${i}`)) : [voucher("v-last", "Mã trang hai")];
  return { json: walletPage(items, 101, page) };
}

const onePage = () => ({ json: walletPage([voucher("v0", "Mã 0"), voucher("v1", "Mã 1")]) });

function quote(body: Json, extra: Json = {}) {
  const item = body.items[0];
  const subtotal = prices[item.variant_id] * item.quantity;
  const applied = Boolean(body.voucher_id) && !("voucher_applied" in extra);
  const discount = applied ? 100_000 : 0;
  return {
    json: {
      lines: [{
        variant_id: item.variant_id, sku: "SKU", product_id: "p", product_slug: "p", product_name: "Sản phẩm",
        color: null, size: null, image: null, unit_list_price: prices[item.variant_id], quantity: item.quantity,
        line_total: subtotal, in_stock: true,
      }],
      eligible_subtotal: subtotal, subtotal, discount_amount: discount, shipping_fee: 0,
      total: subtotal - discount, currency: "VND", voucher_applied: applied,
      voucher_reason: null, voucher_reason_code: null, ...extra,
    },
  };
}

const url = shop + "/checkout?variant_id=sku-1&quantity=1";
const place = (page: Page) => page.locator("button[form=checkout-form]");
const select = (page: Page) => page.getByLabel("Chọn voucher trong ví");
const summary = (page: Page) => page.getByRole("region", { name: "Đơn hàng của bạn" });

async function open(page: Page, setup: (state: Shop) => void = () => {}) {
  const state = await mockShop(page);
  state.intercept = (_method, path, body) => (path === "/checkout/quote" ? quote(body!) : undefined);
  setup(state);
  await page.goto(url);
  await page.getByRole("radio", { name: /COD/ }).check();
  return state;
}

test("đọc đủ các trang ví và gửi đúng mã, mức giảm, tổng", async ({ page }) => {
  const state = await open(page);
  state.intercept = (_method, path, body) => {
    if (path === "/checkout/quote") return quote(body!);
    return undefined;
  };
  await page.route("**/api/v1/me/vouchers?**", (route) =>
    route.fulfill(wallet(Number(new URL(route.request().url()).searchParams.get("page")))),
  );
  await page.reload();
  await page.getByRole("radio", { name: /COD/ }).check();
  await select(page).selectOption("v-last");
  await expect(summary(page)).toContainText("1.350.000");
  await place(page).click();
  await expect(page).toHaveURL(/checkout\/result\//);
  expect(state.called("POST", "/orders")[0].body).toMatchObject({
    voucher_id: "v-last", expected_discount_amount: 100_000, expected_total: 1_350_000,
  });
});

test("ví lỗi: thử lại hoặc bỏ mã sau khi khách xác nhận và báo giá lại", async ({ page }) => {
  let broken = false;
  const state = await open(page);
  await page.route("**/api/v1/me/vouchers?**", (route) =>
    route.fulfill(broken ? { status: 503, json: { message: "Tạm lỗi" } } : onePage()),
  );
  await page.reload();
  await page.getByRole("radio", { name: /COD/ }).check();
  await select(page).selectOption("v0");
  await expect(summary(page)).toContainText("1.350.000");
  broken = true;
  await page.getByRole("link", { name: "Thu thập thêm voucher →" }).click();
  await expect(page).toHaveURL(/\/promotions$/);
  await expect(page.getByRole("heading", { name: "Đặt hàng" })).toHaveCount(0);
  await page.goBack();
  const problem = page.getByRole("region", { name: /Áp dụng Voucher/ });
  await expect(problem.getByRole("button", { name: "Thử lại" })).toBeVisible();
  await expect(place(page)).toBeDisabled();
  await problem.getByRole("button", { name: "Tiếp tục không dùng mã" }).click();
  await expect(summary(page)).toContainText("1.450.000");
  await place(page).click();
  await expect(page).toHaveURL(/checkout\/result\//);
  expect(state.called("POST", "/orders")[0].body!.voucher_id).toBeNull();
});

test("đi nhận mã rồi quay lại vẫn giữ mã, phương thức và SKU", async ({ page }) => {
  await open(page);
  await page.route("**/api/v1/me/vouchers?**", (route) => route.fulfill(onePage()));
  await page.reload();
  await page.getByRole("radio", { name: /COD/ }).check();
  await select(page).selectOption("v1");
  await page.getByRole("link", { name: "Thu thập thêm voucher →" }).click();
  await expect(page).toHaveURL(/\/promotions$/);
  await expect(page.getByRole("heading", { name: "Đặt hàng" })).toHaveCount(0);
  await page.goBack();
  await expect(select(page)).toHaveValue("v1");
  await expect(page.getByRole("radio", { name: /COD/ })).toBeChecked();
  expect(page.url()).toContain("variant_id=sku-1&quantity=1");
});

test("mã không áp dụng được thì hiện lý do và chặn đặt; gỡ mã thì đặt được", async ({ page }) => {
  await open(page, (state) => {
    state.intercept = (_method, path, body) =>
      path === "/checkout/quote"
        ? quote(body!, body!.voucher_id ? { voucher_applied: false, voucher_reason: "Chưa đủ giá trị tối thiểu" } : {})
        : undefined;
  });
  await page.route("**/api/v1/me/vouchers?**", (route) => route.fulfill(onePage()));
  await page.reload();
  await page.getByRole("radio", { name: /COD/ }).check();
  await select(page).selectOption("v1");
  await expect(page.getByText("Chưa đủ giá trị tối thiểu")).toBeVisible();
  await expect(place(page)).toBeDisabled();
  await select(page).selectOption("");
  await expect(place(page)).toBeEnabled();
});

test("thiếu hàng theo báo giá thì khóa đặt", async ({ page }) => {
  const state = await mockShop(page);
  state.soldOut.add("sku-1");
  await page.goto(url);
  await expect(page.getByText("Sản phẩm không đủ hàng cho số lượng này.")).toBeVisible();
  await expect(place(page)).toBeDisabled();
});

test("lỗi 422 về số điện thoại hiện đúng ô và giữ dữ liệu đã nhập", async ({ page }) => {
  await open(page, (state) => {
    state.intercept = (method, path, body) => {
      if (path === "/checkout/quote") return quote(body!);
      if (path === "/orders" && method === "POST")
        return {
          status: 422,
          json: {
            code: "VALIDATION_ERROR", message: "Dữ liệu không hợp lệ",
            details: [{ loc: ["body", "recipient", "phone"], msg: "Số điện thoại không được chấp nhận" }],
          },
        };
      return undefined;
    };
  });
  const phone = page.getByLabel("Số điện thoại", { exact: true });
  await phone.fill("0933333333");
  await place(page).click();
  await expect(page.getByText("Số điện thoại không được chấp nhận")).toBeVisible();
  await expect(phone).toBeFocused();
  await expect(phone).toHaveValue("0933333333");
});

test("lời hướng dẫn thanh toán không nêu tên hạ tầng và nói rõ chế độ thử", async ({ page }) => {
  await open(page);
  const methods = page.getByRole("group", { name: "Phương thức thanh toán" });
  await expect(methods).toContainText("Stripe thử nghiệm");
  await expect(methods).toContainText("khi nhận hàng");
  await expect(methods).not.toContainText("Cloud Run");
});

test("đặt xong thì bản nháp không giữ mã đã dùng cho lần mua sau", async ({ page }) => {
  await open(page);
  await page.route("**/api/v1/me/vouchers?**", (route) => route.fulfill(onePage()));
  await page.reload();
  await page.getByRole("radio", { name: /COD/ }).check();
  await select(page).selectOption("v1");
  await expect(summary(page)).toContainText("1.350.000");
  await place(page).click();
  await expect(page).toHaveURL(/checkout\/result\//);
  await page.goto(url);
  await expect(select(page)).toHaveValue("");
  await expect(summary(page)).toContainText("1.450.000");
});

test("địa chỉ đã lưu không còn hợp lệ: giữ biểu mẫu, chặn đặt, cho đổi địa chỉ", async ({ page }) => {
  await open(page, (state) => {
    state.intercept = (_method, path, body) => {
      if (path !== "/checkout/quote") return undefined;
      return body!.address_id || body!.shipping_address
        ? { status: 422, json: { code: "HTTP_422", message: "INVALID_LOCATION" } }
        : quote(body!);
    };
  });
  await expect(page.getByText("Địa chỉ này không còn hợp lệ")).toBeVisible();
  await expect(page.getByRole("button", { name: "Đổi", exact: true })).toBeVisible();
  await expect(summary(page)).toContainText("1.450.000");
  await expect(place(page)).toBeDisabled();
});

test("503 ngay khi mở checkout: thử lại được, không cần tải lại trang", async ({ page }) => {
  let down = true;
  const state = await mockShop(page);
  state.intercept = (_method, path, body) => {
    if (path !== "/checkout/quote") return undefined;
    return down ? { status: 503, json: { message: "Tạm lỗi" } } : quote(body!);
  };
  await page.goto(url);
  await expect(page.getByRole("heading", { name: "Chưa tải được đơn hàng" })).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(summary(page)).toContainText("1.450.000");
});
