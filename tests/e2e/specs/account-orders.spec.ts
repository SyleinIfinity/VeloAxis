import { expect, test } from "@playwright/test";
import {
  address,
  favorite,
  makeOrder,
  mockAccount,historyOrders,
} from "../fixtures/accountApi";

test("tracking and details preserve status, search and page when returning to the list", async ({
  page,
}) => {
  await mockAccount(page);
  const search = "status=CONFIRMED&q=xe+dap&page=2";
  await page.goto(`/account/orders?${search}`);
  await page.getByRole("link", { name: "Theo dõi đơn", exact: true }).click();
  await page.getByRole("link", { name: "Xem chi tiết đơn hàng" }).click();
  await page.getByRole("link", { name: "Theo dõi đơn hàng →" }).click();
  await page.getByRole("link", { name: "← Đơn hàng của tôi" }).click();
  await expect(page).toHaveURL(`/account/orders?${search}`);
  await expect(page.getByRole("article")).toHaveCount(1);
});

test("out-of-range and invalid pages normalize without losing filters", async ({
  page,
}) => {
  await mockAccount(page);
  for (const [input, expected] of [
    ["999", "2"],
    ["oops", "1"],
    ["-2", "1"],
  ]) {
    await page.goto(`/account/orders?status=CONFIRMED&q=xe+dap&page=${input}`);
    await expect(page).toHaveURL(
      `/account/orders?status=CONFIRMED&q=xe+dap&page=${expected}`,
    );
    await expect(page.getByLabel("Mã đơn hoặc tên sản phẩm")).toHaveValue(
      "xe dap",
    );
  }
});

test("malformed order ID is shown as missing instead of offering a retry", async ({
  page,
}) => {
  await mockAccount(page);
  await page.route("**/api/v1/orders/not-a-uuid", (route) =>
    route.fulfill({
      status: 422,
      json: { detail: [{ msg: "Input should be a valid UUID" }] },
    }),
  );
  await page.goto("/account/orders/not-a-uuid");
  await expect(page.getByRole("alert")).toContainText(
    "Không tìm thấy đơn hàng",
  );
  await expect(page.getByRole("button", { name: "Thử lại" })).toHaveCount(0);
});

test("order tabs request their URL status and reset the page", async ({
  page,
}) => {
  await mockAccount(page);
  const states = [
    "PENDING_PAYMENT",
    "CONFIRMED",
    "PREPARING",
    "SHIPPING",
    "COMPLETED",
    "history",
  ] as const;
  await page.goto("/account/orders?page=2");
  const tabs = page
    .getByRole("navigation", { name: "Lọc trạng thái đơn hàng" })
    .getByRole("button");
  for (let i = 0; i < states.length; i++) {
    const response = page.waitForResponse(
      (r) =>
        r.url().includes("/api/v1/orders?") &&
        new URL(r.url()).searchParams.get(states[i]==="history"?"status_group":"status") === states[i],
    );
    await tabs.nth(i + 1).click();
    await response;
    await expect(tabs.nth(i + 1)).toHaveAttribute("aria-pressed", "true");
    expect(new URL(page.url()).searchParams.get("page")).toBe("1");
  }
  await tabs.first().click();
  expect(new URL(page.url()).searchParams.has("status")).toBe(false);
});

test("COD can cancel before shipment without presenting Stripe actions", async ({
  page,
}) => {
  const cod = {
    ...makeOrder(1),
    payment_method: "cod" as const,
    stripe_mode: null,
    payment_deadline: "",
    paid_at: null,
    payment_status: "PENDING" as const,
    cancel_eligible: true,
  };
  const calls = await mockAccount(page, { orders: [cod] });
  await page.goto(`/account/orders/${cod.id}`);
  await expect(page.getByText("Thanh toán khi nhận hàng (COD)")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tiếp tục thanh toán" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Kiểm tra thanh toán" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Hủy đơn", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.locator(".order-timeline strong").first()).toHaveText(
    "Đã hủy",
  );
  expect(calls.cancel).toBe(1);
});

test("review, shipping and completed orders expose no cancel or pay action", async ({
  page,
}) => {
  const orders = [
    {
      ...makeOrder(1),
      status: "PENDING_PAYMENT" as const,
      payment_status: "REVIEW_REQUIRED" as const,
      paid_at: null,
    },
    { ...makeOrder(2), status: "SHIPPING" as const },
    { ...makeOrder(3), status: "COMPLETED" as const },
  ];
  await mockAccount(page, { orders });
  for (const order of orders) {
    await page.goto(`/account/orders/${order.id}`);
    await expect(
      page.getByRole("heading", { name: `Đơn ${order.number}`, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Hủy đơn", exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Tiếp tục thanh toán" }),
    ).toHaveCount(0);
  }
  await page.goto(`/account/orders/${orders[0].id}`);
  await expect(page.getByRole("status")).toContainText("đối soát");
  const request = page.waitForRequest(
    (r) =>
      r.method() === "GET" &&
      r.url().endsWith(`/api/v1/orders/${orders[0].id}`),
  );
  await page.getByRole("button", { name: "Kiểm tra thanh toán" }).click();
  await request;
  await expect(page).toHaveURL(`/account/orders/${orders[0].id}`);
});

test("reorder multiple lines opens the exact SKU at current catalog price", async ({
  page,
}) => {
  const first = makeOrder(1);
  const bottle = {
    ...first.items[0],
    variant_id: "bottle-default",
    sku: "bottle-default",
    product_name: "Bình nước Flow",
    product_slug: "binh-nuoc-flow",
    color: "",
    size: "",
    image: "/catalog/photos/bottle.png",
    unit_price: 170000,
    line_total: 170000,
  };
  first.items = [
    { ...first.items[0], unit_price: 19000000, line_total: 19000000 },
    bottle,
  ];
  first.total = first.subtotal = 19170000;
  await mockAccount(page, { orders: [first] });
  await page.goto(`/account/orders/${first.id}`);
  for (const [name, slug, sku, price] of [
    ["VeloAxis R1", "veloaxis-r1", "r1-green-m", "20.900.000"],
    ["Bình nước Flow", "binh-nuoc-flow", "bottle-default", "180.000"],
  ]) {
    await page.getByRole("button", { name: "Mua lại", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: new RegExp(name) })
      .click();
    await expect(page).toHaveURL(`/products/${slug}?variant_id=${sku}`);
    await expect(page.getByTestId("selected-price")).toContainText(price);
    await page.goBack();
  }
  await expect(
    page.getByRole("region", { name: "Đơn hàng của bạn" }),
  ).toContainText("19.170.000");
});

test("address default switching and deletion refresh the profile summary", async ({
  page,
}) => {
  const second = {
    ...address,
    id: "22222222-2222-2222-2222-222222222223",
    address_line: "12 Lê Lợi",
    is_default: false,
  };
  await mockAccount(page, { addresses: [address, second] });
  await page.goto("/account/address");
  await page
    .locator(".address-card")
    .filter({ hasText: "12 Lê Lợi" })
    .getByRole("button", { name: "Đặt mặc định" })
    .click();
  await page.goto("/account");
  await expect(page.locator(".profile-default-address-value")).toContainText(
    "12 Lê Lợi",
  );
  await page.goto("/account/address");
  await page
    .locator(".address-card")
    .filter({ hasText: "12 Lê Lợi" })
    .getByRole("button", { name: "Xóa", exact: true })
    .click();
  await page.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(page.locator(".address-card")).toHaveCount(1);
  await page.goto("/account");
  await expect(page.locator(".profile-default-address-value")).toContainText(
    address.address_line,
  );
});

test("removing a favorite retains the other saved SKU", async ({ page }) => {
  await mockAccount(page, {
    favorites: [
      favorite,
      { ...favorite, variant_id: "r1-black-m", color: "Đen" },
    ],
  });
  await page.goto("/account/favorites");
  await page
    .locator(".favorite-card")
    .first()
    .getByRole("button", { name: /Bỏ yêu thích/ })
    .click();
  await expect(page.locator(".favorite-card")).toHaveCount(1);
  await expect(page.locator(".favorite-card")).toContainText("Đen");
  await page.reload();
  await expect(page.locator(".favorite-card")).toHaveCount(1);
});

test("missing provider response and unsafe checkout URLs give a recoverable error", async ({
  page,
}) => {
  await mockAccount(page, { pending: true });
  const path = `/account/orders/${makeOrder(1).id}`;
  for (const body of [
    "not json",
    JSON.stringify({ checkout_url: "https://[invalid]" }),
    JSON.stringify({
      checkout_url: "https://checkout.stripe.com:444/pay/test",
    }),
    JSON.stringify({ checkout_url: "javascript:alert(1)" }),
  ]) {
    await page.route("**/api/v1/orders/*/checkout", (route) =>
      route.fulfill({ status: 200, body, contentType: "application/json" }),
    );
    await page.goto(path);
    await page.getByRole("button", { name: "Tiếp tục thanh toán" }).click();
    await expect(page.getByRole("alert")).toContainText(
      /Chưa mở được thanh toán|chưa được xác minh/,
    );
    await expect(page).toHaveURL(path);
  }
});

test("lọc nhóm trên máy chủ và giữ tab khi đổi kích thước", async ({ page }) => {
  await mockAccount(page);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto("/account/orders?status=RETURNED");
  const tabs = page.getByRole("navigation", { name: "Lọc trạng thái đơn hàng" });
  await expect(tabs.getByRole("button")).toHaveCount(7);
  const active = tabs.getByRole("button", { name: "Lịch sử" });
  await expect(active).toHaveAttribute("aria-pressed", "true");
  await expect(active).toBeInViewport();
  for (const [name, status] of [["Đang chuẩn bị", "PREPARING"], ["Lịch sử", "history"]]) {
    const request = page.waitForRequest((r) => r.url().includes(status==="history"?"status_group=history":`status=${status}`));
    await tabs.getByRole("button", { name }).click();
    await request;
  }
});

test("chi tiết đơn hiện dòng giảm đã lưu, ẩn khi bằng 0", async ({ page }) => {
  const discounted = { ...makeOrder(1), subtotal: 1_450_000, discount_amount: 100_000, total: 1_350_000 };
  await mockAccount(page, { orders: [discounted, makeOrder(2)] });
  await page.goto(`/account/orders/${discounted.id}`);
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("Giảm giá");
  await expect(summary).toContainText("100.000");
  await expect(summary).toContainText("1.350.000");
  await page.goto(`/account/orders/${makeOrder(2).id}`);
  await expect(summary).not.toContainText("Giảm giá");
});

test("theo dõi: mốc hiện tại, mã đơn ở dòng phụ sao chép được", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await mockAccount(page);
  const order = makeOrder(1);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto(`/account/orders/${order.id}/tracking`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Theo dõi đơn hàng");
  await expect(page.locator("[aria-current=step]")).toContainText("Đã xác nhận");
  await page.getByRole("button", { name: "Sao chép mã đơn" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(order.number);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test("thẻ đơn có một hành động chính theo trạng thái", async ({ page }) => {
  const shipping = { ...makeOrder(1), status: "SHIPPING" as const };
  const done = { ...makeOrder(2), status: "COMPLETED" as const };
  const pending = {
    ...makeOrder(3), status: "PENDING_PAYMENT" as const, payment_status: "PENDING" as const,
    checkout_eligible: true, cancel_eligible: true,
  };
  await mockAccount(page, { orders: [shipping, done, pending] });
  await page.goto("/account/orders");
  const card = (n: string) => page.getByRole("article", { name: n });
  await expect(card(shipping.number).locator(".primary")).toHaveText("Theo dõi đơn");
  await expect(card(done.number).locator(".primary")).toHaveText("Mua lại");
  await expect(card(pending.number).locator(".primary")).toHaveText("Thanh toán");
  await expect(card(shipping.number).getByRole("button", { name: "Thanh toán" })).toHaveCount(0);
});

for (const width of [320, 390])
  test(`tab trạng thái đang chọn nằm trong vùng nhìn thấy ở ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await mockAccount(page);
    await page.goto("/account/orders?status=RETURNED");
    const active = page.locator('.order-tabs [aria-pressed="true"]');
    await expect(active).toHaveText("Lịch sử");
    // Viền 1px của khung tab có thể cắt chưa tới nửa pixel.
    await expect(active).toBeInViewport({ ratio: 0.99 });
  });

test("tab đang chọn vẫn nhìn thấy khi font tải xong sau lúc trang đã cuộn", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await mockAccount(page);
  let release!: () => void;
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\.(woff2?|ttf)(\?.*)?$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto("/account/orders?status=RETURNED", { waitUntil: "domcontentloaded" });
  const list = page.locator(".order-tabs");
  const active = list.locator('[aria-pressed="true"]');
  await expect(active).toBeInViewport({ ratio: 0.99 });
  const before = await list.evaluate((element) => element.scrollWidth);
  release();
  // Font thật rộng hơn font tạm, nên thanh tab phải giãn ra thì ca này mới có nghĩa.
  await expect.poll(() => list.evaluate((element) => element.scrollWidth)).toBeGreaterThan(before);
  await expect(active).toBeInViewport({ ratio: 0.99 });
});

test("seven historical orders remain distinct across two pages",async({page})=>{
 const orders=historyOrders();
 await mockAccount(page,{orders});
 await page.goto("/account/orders?status=EXPIRED");
 await expect(page.getByText("7 đơn trong lịch sử")).toBeVisible();
 const numbers=page.locator(".order-card h2");
 await expect(numbers).toHaveCount(5);
 const seen=await numbers.allTextContents();
 await page.getByRole("button",{name:"Sau",exact:true}).click();
 await expect(numbers).toHaveCount(2);
 expect([...seen,...await numbers.allTextContents()]).toEqual(orders.filter(o=>!["SHIPPING","COMPLETED"].includes(o.status)).map(o=>o.number));
});
for(const status of ["CANCELLED","EXPIRED","RETURNED","COMPLETED","SHIPPING","CONFIRMED","PREPARING","PENDING_PAYMENT"] as const){
 test("tracking visibility "+status,async({page})=>{
  const order={...makeOrder(1),status};
  await mockAccount(page,{orders:[order]});
  await page.goto("/account/orders");
  const count=["CANCELLED","EXPIRED","RETURNED","COMPLETED"].includes(status)?0:1;
  const detail=page.getByRole("link",{name:"Xem chi tiết",exact:true});
  await expect(detail).toBeVisible();
  await expect(page.getByRole("link",{name:/Theo dõi đơn/})).toHaveCount(count);
  await detail.click();
  await expect(page.locator(".order-timeline")).toBeVisible();
  await expect(page.getByRole("link",{name:/Theo dõi đơn/})).toHaveCount(count);
 });
}
