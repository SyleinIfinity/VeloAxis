import { expect, test, type Page } from "@playwright/test";
import { customer, mockShop, orderDto, shop, type Json, type Shop } from "../fixtures/shopApi";

// Trang kết quả và thao tác theo trạng thái ở chế độ API (nhiệm vụ 04).
const id = "00000000-0000-0000-0000-000000000004";
const stripe = (overrides: Json = {}) =>
  orderDto({
    status: "PENDING_PAYMENT", payment_method: "stripe", payment_status: "PENDING",
    checkout_eligible: true, cancel_eligible: true,
    history: [{ status: "PENDING_PAYMENT", at: "2026-12-30T00:00:00Z" }],
    ...overrides,
  });

async function open(page: Page, order: Json) {
  const state = await mockShop(page);
  state.orders = [order];
  return state;
}
const result = (page: Page) => page.goto(`${shop}/checkout/result/${id}`);
const heading = (page: Page, name: string) => expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();

test("COD vừa đặt: thành công, chưa thu, không có nút Stripe", async ({ page }) => {
  await open(page, orderDto());
  await result(page);
  await heading(page, "Đặt hàng thành công");
  await expect(page.getByText("Trả tiền mặt cho người giao hàng khi nhận hàng.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Thanh toán/ })).toHaveCount(0);
});

test("đang xác nhận: tối đa 5 lần cách 3 giây rồi báo đã dừng", async ({ page }) => {
  const state = await open(page, stripe({ payment_status: "PROCESSING", checkout_eligible: false }));
  await page.clock.install();
  await result(page);
  await heading(page, "Đang xác nhận thanh toán");
  for (let i = 0; i < 8; i += 1) {
    await page.clock.runFor(3_100);
    await page.waitForTimeout(100);
  }
  expect(state.called("GET", `/orders/${id}`)).toHaveLength(6);
  await expect(page.getByText("Đã dừng tự kiểm tra")).toBeVisible();
  await expect(page.getByRole("button", { name: "Kiểm tra lại" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Chi tiết đơn" })).toBeVisible();
});

for (const [label, overrides, title] of [
  ["cần đối soát", { payment_status: "REVIEW_REQUIRED" }, "Cần đối soát"],
  ["đã trả hàng", { status: "RETURNED", payment_status: "SUCCEEDED", cancel_eligible: false }, "Đã trả hàng"],
  ["đã hoàn tiền", { status: "RETURNED", payment_status: "REFUNDED", cancel_eligible: false }, "Đã hoàn tiền"],
] as const)
  test(`${label}: không trả tiếp, không hủy`, async ({ page }) => {
    await open(page, stripe(overrides));
    await result(page);
    await heading(page, title);
    await expect(page.getByRole("button", { name: /Thanh toán|Hủy đơn/ })).toHaveCount(0);
    await page.getByRole("link", { name: "Chi tiết đơn" }).click();
    await expect(page.getByRole("heading", { name: /^Đơn VX-04/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Tiếp tục thanh toán|Hủy đơn/ })).toHaveCount(0);
  });

test("đơn không tồn tại hoặc mã sai: lối về danh sách, không thử lại", async ({ page }) => {
  await open(page, orderDto());
  await page.goto(`${shop}/checkout/result/00000000-0000-0000-0000-999999999999`);
  await expect(page.getByRole("heading", { name: "Không tìm thấy đơn" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Đơn hàng của tôi" }).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Thử lại" })).toHaveCount(0);
});

test("lỗi mạng: giữ mã đơn, thử lại, không tạo đơn hay phiên mới", async ({ page }) => {
  const state = await open(page, orderDto());
  let down = true;
  state.intercept = (_m, path) =>
    path === `/orders/${id}` && down ? { status: 503, json: { message: "Tạm lỗi" } } : undefined;
  await result(page);
  await expect(page.getByText(id)).toBeVisible();
  down = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await heading(page, "Đặt hàng thành công");
  expect(state.calls.filter((c) => c.method === "POST")).toHaveLength(0);
});

const session = (url: string) => ({ json: { payment_id: "p1", status: "PENDING", checkout_url: url } });

async function stripeOpened(page: Page) {
  const visits: string[] = [];
  await page.route("https://checkout.stripe.com/**", (route) => {
    visits.push(route.request().url());
    return route.fulfill({ contentType: "text/html", body: "stripe" });
  });
  return visits;
}

test("thanh toán lại: đọc lại đơn rồi mới mở Stripe", async ({ page }) => {
  const state = await open(page, stripe({ payment_status: "FAILED" }));
  const visits = await stripeOpened(page);
  state.intercept = (_m, path) =>
    path === `/orders/${id}/checkout` ? session("https://checkout.stripe.com/c/pay/b") : undefined;
  await result(page);
  await page.getByRole("button", { name: "Thanh toán lại" }).click();
  await expect.poll(() => visits.length).toBe(1);
  expect(state.called("POST", `/orders/${id}/checkout`)).toHaveLength(1);
});

test("link đến muộn sau khi đơn cần đối soát thì bỏ", async ({ page }) => {
  const state: Shop = await open(page, stripe({ payment_status: "FAILED" }));
  const visits = await stripeOpened(page);
  state.intercept = (_m, path) => {
    if (path !== `/orders/${id}/checkout`) return undefined;
    state.orders = [stripe({ payment_status: "REVIEW_REQUIRED" })];
    return session("https://checkout.stripe.com/c/pay/b");
  };
  await result(page);
  await page.getByRole("button", { name: "Thanh toán lại" }).click();
  await heading(page, "Cần đối soát");
  expect(visits).toHaveLength(0);
});

test("liên kết thanh toán lạ không được mở", async ({ page }) => {
  const state = await open(page, stripe({ payment_status: "FAILED" }));
  state.intercept = (_m, path) =>
    path === `/orders/${id}/checkout` ? session("https://evil.example/pay") : undefined;
  await result(page);
  await page.getByRole("button", { name: "Thanh toán lại" }).click();
  await expect(page.getByRole("alert")).toContainText("chưa được xác minh");
  expect(page.url()).toContain("/checkout/result/");
});

test("mua lại kiểm tra tồn: SKU hết hàng không chọn được", async ({ page }) => {
  const item = (variant_id: string) => ({ ...orderDto().items[0], variant_id, sku: variant_id });
  await open(page, orderDto({ status: "COMPLETED", items: [item("v-con"), item("v-het"), item("v-an")] }));
  const variant = (vid: string, inStock: boolean) => ({
    id: vid, color: "Đen", size: vid, list_price: 100_000, in_stock: inStock, image: "", option_values: {},
  });
  // v-an đã ngừng bán nên danh mục không trả về.
  await page.route("**/api/v1/variants?**", (route) =>
    route.fulfill({
      json: [{
        id: "p1", slug: "san-pham-1", name: "Sản phẩm 1", kind: "ACCESSORY", category: "c", category_name: "c",
        brand: "b", primary_image: "", images: [], variants: [variant("v-con", true), variant("v-het", false)],
      }],
    }),
  );
  await page.goto(`${shop}/account/orders`);
  await page.getByRole("button", { name: "Mua lại", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Chọn sản phẩm đặt lại" });
  await expect(dialog.getByRole("link")).toHaveCount(1);
  await expect(dialog.getByRole("link")).toContainText("v-con");
  await expect(dialog).toContainText("Tạm hết hàng");
});

test("chi tiết đơn chờ thanh toán chỉ có một hành động chính", async ({ page }) => {
  await open(page, stripe());
  await page.goto(`${shop}/account/orders/${id}`);
  await expect(page.locator(".order-overview .button.primary:visible")).toHaveText(["Tiếp tục thanh toán"]);
});

const soon = () => new Date(Date.now() + 60_000).toISOString();

for (const [screen, url, button] of [
  ["trang kết quả", `/checkout/result/${id}`, "Thanh toán lại"],
  ["chi tiết đơn", `/account/orders/${id}`, "Tiếp tục thanh toán"],
] as const)
  test(`${screen}: hết hạn trong lúc xem thì đọc lại đơn và bỏ nút thanh toán`, async ({ page }) => {
    await page.clock.install();
    const deadline = soon();
    const state = await open(page, stripe({ payment_status: "FAILED", payment_deadline: deadline }));
    await page.goto(shop + url);
    const pay = page.getByRole("button", { name: button });
    await expect(pay).toBeVisible();
    const reads = state.called("GET", `/orders/${id}`).length;
    state.orders = [
      stripe({ status: "EXPIRED", payment_status: "EXPIRED", payment_deadline: deadline, checkout_eligible: false }),
    ];
    await page.clock.runFor(65_000);
    await expect(pay).toHaveCount(0);
    expect(state.called("GET", `/orders/${id}`).length).toBeGreaterThan(reads);
    expect(state.called("POST", `/orders/${id}/checkout`)).toHaveLength(0);
  });

async function runChecks(page: Page, times: number) {
  for (let i = 0; i < times; i += 1) {
    await page.clock.runFor(3_100);
    await page.waitForTimeout(100);
  }
}

async function visit(page: Page, path: string) {
  await page.evaluate((to) => {
    history.pushState({ usr: null, key: "t", idx: 1 }, "", to);
    dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
  }, path);
}

const other = "00000000-0000-0000-0000-000000000005";
const processing = () => stripe({ payment_status: "PROCESSING", checkout_eligible: false });

async function confirming(page: Page) {
  await page.clock.install();
  const state = await open(page, processing());
  await result(page);
  await heading(page, "Đang xác nhận thanh toán");
  await runChecks(page, 1);
  return state;
}

test("tự kiểm tra: dừng ngay khi có kết quả", async ({ page }) => {
  const state = await confirming(page);
  state.orders = [stripe({ status: "CONFIRMED", payment_status: "SUCCEEDED", checkout_eligible: false })];
  await runChecks(page, 1);
  await heading(page, "Thanh toán thành công");
  const reads = state.called("GET", `/orders/${id}`).length;
  await runChecks(page, 4);
  expect(state.called("GET", `/orders/${id}`)).toHaveLength(reads);
});

test("tự kiểm tra: đổi đơn thì dừng đơn cũ", async ({ page }) => {
  const state = await confirming(page);
  state.orders.push(orderDto({ id: other, number: "VX-05" }));
  await visit(page, `/checkout/result/${other}`);
  await heading(page, "Đặt hàng thành công");
  const reads = state.called("GET", `/orders/${id}`).length;
  await runChecks(page, 4);
  expect(state.called("GET", `/orders/${id}`)).toHaveLength(reads);
});

test("tự kiểm tra: rời trang thì dừng", async ({ page }) => {
  const state = await confirming(page);
  await visit(page, "/");
  await expect(page.getByRole("heading", { name: "Đang xác nhận thanh toán" })).toHaveCount(0);
  const reads = state.called("GET", `/orders/${id}`).length;
  await runChecks(page, 4);
  expect(state.called("GET", `/orders/${id}`)).toHaveLength(reads);
});

test("tự kiểm tra: phiên đổi sang tài khoản khác thì dừng, không hiện đơn người trước", async ({ page }) => {
  await page.clock.install();
  const state = await open(page, processing());
  let release!: () => void;
  const slow = new Promise<void>((resolve) => (release = resolve));
  let first = true;
  state.intercept = async (_m, path) => {
    if (path === `/orders/${id}` && first) {
      first = false;
      await slow;
    }
    return undefined;
  };
  await result(page);
  await expect.poll(() => state.called("GET", `/orders/${id}`).length).toBe(1);
  await page.clock.runFor(31_000); // phiên đã cũ, quay lại tab sẽ được đọc lại
  release();
  await heading(page, "Đang xác nhận thanh toán");
  // Tab khác đã đăng nhập tài khoản B; đơn này không thuộc B.
  state.user = customer("khach-b");
  state.orders = [];
  await page.evaluate(() => {
    window.dispatchEvent(new Event("visibilitychange"));
  });
  await heading(page, "Không tìm thấy đơn");
  await expect(page.getByText("VX-04")).toHaveCount(0);
  const reads = state.called("GET", `/orders/${id}`).length;
  await runChecks(page, 4);
  expect(state.called("GET", `/orders/${id}`)).toHaveLength(reads);
});
