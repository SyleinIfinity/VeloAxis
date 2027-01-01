import { expect, test } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { user as accountUser } from "../fixtures/accountApi";

test("real API: public privacy, responsive layout, login return focus, claim, wallet and logout isolation", async ({
  page,
}) => {
  test.setTimeout(60_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const directory = process.env.E2E_SCREENSHOT_DIR;
  if (directory) await mkdir(directory, { recursive: true });
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/products?sale_only=true");
    await expect(page.locator(".product-card").first()).toBeVisible();
    if (directory)
      await page.screenshot({
        path: path.join(directory, `before-promotions-${width}.png`),
        fullPage: true,
      });
    await page.goto("/promotions");
    await expect(
      page.getByRole("heading", { name: "Khám phá voucher" }),
    ).toBeVisible();
    await expect(page.locator(".voucher-card")).toHaveCount(4);
    await expect(
      page.getByText("Ưu đãi tặng riêng", { exact: true }),
    ).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    if (directory)
      await page.screenshot({
        path: path.join(directory, `promotions-${width}.png`),
        fullPage: true,
      });
    await page
      .getByRole("button", { name: "Chi tiết điều kiện →" })
      .first()
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "không giảm phí vận chuyển",
    );
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  await page
    .getByRole("button", { name: "Giảm tiền mặt", exact: true })
    .click();
  await expect(page.locator(".voucher-card")).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: "Đã hết lượt", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Thu thập", exact: true }).click();
  await expect(page).toHaveURL(/\/login\?return_to=/);
  await page.getByLabel("Tên đăng nhập").fill("voucher-e2e");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("E2eVoucher123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/promotions\?focus=/);
  const focused = page.locator(".voucher-card-focused");
  await expect(focused).toBeFocused();
  const claimResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/claim") &&
      response.request().method() === "POST",
  );
  await focused.getByRole("button", { name: "Thu thập", exact: true }).click();
  expect((await claimResponse).status()).toBe(201);
  await expect(
    focused.getByRole("link", { name: "✓ Đã lưu · Xem ví" }),
  ).toBeVisible();
  await focused.getByRole("link", { name: "✓ Đã lưu · Xem ví" }).click();
  await expect(page).toHaveURL(/\/account\/vouchers$/);
  await expect(page.locator(".voucher-card")).toHaveCount(3);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBeTruthy();
    if (directory)
      await page.screenshot({
        path: path.join(directory, `wallet-${width}.png`),
        fullPage: true,
      });
  }
  await page.getByRole("button", { name: /^Hết hạn/ }).click();
  await expect(page.locator(".voucher-card")).toHaveCount(1);
  await page.getByRole("button", { name: /^Đang giữ theo đơn/ }).click();
  await expect(page.getByText("Chưa có voucher ở mục này")).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await page.getByLabel("Tên đăng nhập").fill("voucher-other");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("E2eVoucher123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/account(?:\/vouchers)?$/);
  await page.goto("/account/vouchers");
  await expect(page.locator(".voucher-card")).toHaveCount(1);
  await expect(
    page.getByText("Ưu đãi tặng riêng", { exact: true }),
  ).toHaveCount(0);
  await page.goto("/khuyen-mai");
  await expect(
    page.getByRole("heading", { name: "Khám phá voucher" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("API failures show retry, no fixture fallback; empty response shows empty state", async ({
  page,
}) => {
  await page.route("**/api/v1/promotions", (route) =>
    route.fulfill({ status: 503, json: { message: "Unavailable" } }),
  );
  await page.goto("/promotions");
  await expect(page.getByRole("alert")).toContainText(
    "Chưa tải được khuyến mãi",
  );
  await expect(page.locator(".voucher-card")).toHaveCount(0);
  await page.unroute("**/api/v1/promotions");
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.locator(".voucher-card")).toHaveCount(4);
  await page.route("**/api/v1/promotions", (route) =>
    route.fulfill({ json: [] }),
  );
  await page.reload();
  await expect(page.getByText("Chưa có voucher phù hợp")).toBeVisible();
});

test("claim 409 refreshes quota, wallet errors and empty states have no fixture fallback", async ({
  page,
}) => {
  const login = await page.request.post("/api/v1/auth/login", {
    data: { username: "voucher-e2e", password: "E2eVoucher123!" },
  });
  expect(login.ok()).toBeTruthy();
  await page.goto("/promotions");
  const claimable = page
    .locator(".voucher-card")
    .filter({
      has: page.getByRole("button", { name: "Thu thập", exact: true }),
    })
    .first();
  await expect(claimable).toBeVisible();
  const releaseId = (await claimable.getAttribute("id"))!.replace(
    "voucher-",
    "",
  );
  await page.route(`**/api/v1/promotions/${releaseId}/claim`, (route) =>
    route.fulfill({
      status: 409,
      json: {
        code: "VOUCHER_OUT_OF_QUOTA",
        message: "Voucher đã hết lượt nhận.",
      },
    }),
  );
  let refreshed = false;
  await page.route("**/api/v1/promotions", async (route) => {
    const response = await route.fetch();
    const items = await response.json();
    await route.fulfill({
      json: items.map((item: { id: string; quota: number }) =>
        item.id === releaseId
          ? { ...item, remaining_quota: 0, issued_count: item.quota }
          : item,
      ),
    });
    refreshed = true;
  });
  await claimable
    .getByRole("button", { name: "Thu thập", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Voucher đã hết lượt nhận.",
  );
  await expect(
    page
      .locator(`#voucher-${releaseId}`)
      .getByRole("button", { name: "Đã hết lượt", exact: true }),
  ).toBeDisabled();
  await expect.poll(() => refreshed).toBeTruthy();
  await page.route("**/api/v1/me/vouchers?*", (route) =>
    route.fulfill({ status: 503, json: { message: "Unavailable" } }),
  );
  await page.goto("/account/vouchers");
  await expect(page.getByRole("alert")).toContainText(
    "Chưa tải được ví voucher",
  );
  await expect(page.locator(".voucher-card")).toHaveCount(0);
  await page.unroute("**/api/v1/me/vouchers?*");
  await page.getByRole("button", { name: "Thử lại", exact: true }).click();
  await expect(page.locator(".voucher-card").first()).toBeVisible();
  await page.route("**/api/v1/me/vouchers?*", (route) =>
    route.fulfill({
      json: {
        items: [],
        total: 0,
        page: 1,
        page_size: 20,
        counts: { AVAILABLE: 0, HELD: 0, USED: 0, EXPIRED: 0 },
      },
    }),
  );
  await page.reload();
  await expect(page.getByText("Chưa có voucher ở mục này")).toBeVisible();
});

test("applicable products use the real Catalog API for public and privately owned releases", async ({
  page,
}) => {
  await page.goto("/promotions");
  const card = page.locator(".voucher-card").filter({
    has: page.getByRole("heading", {
      name: "Lăn bánh cùng VeloAxis",
      exact: true,
    }),
  });
  await card
    .getByRole("link", { name: "Xem sản phẩm áp dụng", exact: true })
    .click();
  await expect(page).toHaveURL(/\/products\?release_id=/);
  await expect(page.locator(".product-card")).toHaveCount(2);
  expect(
    (
      await page.request.post("/api/v1/auth/login", {
        data: { username: "voucher-e2e", password: "E2eVoucher123!" },
      })
    ).ok(),
  ).toBeTruthy();
  await page.goto("/account/vouchers");
  const targeted = page.getByRole("article", {
    name: "Ưu đãi tặng riêng",
    exact: true,
  });
  await targeted
    .getByRole("link", { name: "Xem sản phẩm áp dụng", exact: true })
    .click();
  await expect(page).toHaveURL(/\/products\?release_id=/);
  await expect(page.locator(".product-card")).toHaveCount(2);
  const products = await page.request.get(
    "/api/v1/products" + new URL(page.url()).search,
  );
  expect(products.headers()["cache-control"]).toBe("private, no-store");
});

for (const role of ["ADMIN", "STAFF"] as const) {
  test(`${role} sees a clear wallet permission message without requesting the Customer API`, async ({
    page,
  }) => {
    await page.route("**/api/v1/me", (route) =>
      route.fulfill({ json: { ...accountUser, role } }),
    );
    let walletCalls = 0;
    await page.route("**/api/v1/me/vouchers?*", (route) => {
      walletCalls += 1;
      return route.fulfill({ status: 403, json: { message: "Customer only" } });
    });
    await page.goto("/account/vouchers");
    await expect(
      page.getByRole("heading", { name: "Ví voucher", exact: true }),
    ).toBeVisible();
    await expect(page.getByRole("status")).toHaveText(
      "Ví voucher dành riêng cho tài khoản khách hàng.",
    );
    await expect(
      page.getByRole("link", { name: "Voucher của tôi", exact: true }),
    ).toHaveCount(0);
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Xem khuyến mãi", exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByRole("status")).toHaveText(
      "Ví voucher dành riêng cho tài khoản khách hàng.",
    );
    expect(walletCalls).toBe(0);
    await expect(page.getByRole("button", { name: /^Thông báo/ })).toHaveCount(
      0,
    );
  });
}

test("real API: claim, filter SKU, apply and remove, hold on COD, cancel and follow inbox", async ({
  page,
}) => {
  const headers = { "X-Requested-With": "VeloAxis" };
  expect(
    (
      await page.request.post("/api/v1/auth/login", {
        data: { username: "voucher-other", password: "E2eVoucher123!" },
      })
    ).ok(),
  ).toBeTruthy();
  const address = await page.request.post("/api/v1/me/addresses", {
    headers,
    data: {
      province_code: "01",
      ward_code: "00004",
      address_line: "Địa chỉ kiểm thử 04",
    },
  });
  expect(address.status()).toBe(201);
  await page.goto("/promotions");
  const title = "Khởi động hành trình";
  const card = page.getByRole("article", { name: title });
  const claim = page.waitForResponse((r) => r.url().endsWith("/claim"));
  await card.getByRole("button", { name: "Thu thập" }).click();
  const voucher = await (await claim).json();
  await card.getByRole("link", { name: /Đã lưu/ }).click();
  await card.getByRole("link", { name: "Dùng ngay" }).click();
  await expect(page).toHaveURL("/products?release_id=" + voucher.release_id);
  await expect(page.locator(".product-card")).toHaveCount(2);
  await page.goto("/checkout?variant_id=voucher-bike-3000000&quantity=1");
  const select = page.getByLabel("Chọn voucher trong ví");
  const quote = page.waitForResponse(
    (r) =>
      r.url().endsWith("/checkout/quote") &&
      r.request().postDataJSON().voucher_id === voucher.id,
  );
  await select.selectOption(voucher.id);
  expect((await (await quote).json()).discount_amount).toBe(300000);
  await expect(page.getByText(/Đã áp dụng voucher/)).toBeVisible();
  await select.selectOption("");
  await expect(page.getByText(/Đã áp dụng voucher/)).toHaveCount(0);
  await select.selectOption(voucher.id);
  await expect(page.getByText(/Đã áp dụng voucher/)).toBeVisible();
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByRole("radio", { name: /COD/ }).check();
  const created = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/v1/orders") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  expect(response.request().postDataJSON().voucher_id).toBe(voucher.id);
  const order = await response.json();
  expect(order.discount_amount).toBe(300000);
  await page.goto("/account/vouchers");
  await page.getByRole("button", { name: "Đang giữ theo đơn (1)" }).click();
  await card.getByRole("link", { name: "Xem đơn đang giữ" }).click();
  await expect(page).toHaveURL("/account/orders/" + order.id);
  await expect(
    page.getByText("Đơn " + order.number, { exact: true }),
  ).toBeVisible();
  const cancelled = await page.request.post(
    "/api/v1/orders/" + order.id + "/cancel",
    { headers },
  );
  expect(cancelled.ok()).toBeTruthy();
  expect((await cancelled.json()).discount_amount).toBe(order.discount_amount);
  await page.goto("/account/vouchers");
  await expect(card).toBeVisible();
  const count = (
    await (
      await page.request.get("/api/v1/me/notifications?unread=true")
    ).json()
  ).total;
  expect(count).toBeGreaterThan(0);
  await page
    .getByRole("button", { name: `Thông báo, ${count} chưa đọc` })
    .click();
  await page.getByText("Cập nhật đơn hàng").first().click();
  await expect(page).toHaveURL("/account/orders/" + order.id);
  await expect(
    page.getByRole("button", { name: `Thông báo, ${count - 1} chưa đọc` }),
  ).toBeVisible();
});

test("real API: capped percentage and private grants use different wallet IDs", async ({
  page,
}) => {
  const login = await page.request.post("/api/v1/auth/login", {
    data: { username: "voucher-e2e", password: "E2eVoucher123!" },
  });
  expect(login.ok()).toBeTruthy();
  const wallet = await page.request.get(
    "/api/v1/me/vouchers?status=AVAILABLE&page=1&page_size=20",
  );
  const { items } = await wallet.json();
  await page.goto("/checkout?variant_id=voucher-bike-5000000&quantity=1");
  const selector = page.getByLabel("Chọn voucher trong ví");
  for (const [title, amount] of [
    ["Sẵn sàng khám phá", 250000],
    ["Ưu đãi tặng riêng", 200000],
  ] as const) {
    const item = items.find(
      (entry: { title: string }) => entry.title === title,
    );
    const quote = page.waitForResponse(
      (response) =>
        response.url().endsWith("/checkout/quote") &&
        response.request().postDataJSON().voucher_id === item.id,
    );
    await selector.selectOption(item.id);
    expect(await (await quote).json()).toMatchObject({
      voucher_applied: true,
      discount_amount: amount,
    });
    await expect(page.getByText(/Đã áp dụng voucher/)).toContainText(
      amount.toLocaleString("vi-VN"),
    );
  }
});
