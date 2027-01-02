import { expect, test } from "@playwright/test";

const office = "http://127.0.0.1:5280";
const stock = {
  variant_id: "v-1",
  sku: "SKU-TEST",
  product_id: "p-1",
  product_code: "SP-000001",
  product_name: "Xe kiểm thử",
  on_hand: 5,
  reserved: 2,
  available: 3,
  version: 7,
};

test("report low-stock link applies its filters once and inventory remains interactive", async ({ page }) => {
  const requests: URL[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && /maximum update depth/i.test(message.text()))
      errors.push(message.text());
  });
  await page.route("**/api/v1/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/internal/me")
      return route.fulfill({ json: {
        id: "admin-test", role: "ADMIN", status: "ACTIVE",
        username: "admin", employee_code: "QT-000001",
      } });
    if (url.pathname === "/api/v1/admin/reports/summary")
      return route.fulfill({ json: {
        as_of: "2026-12-30T00:00:00Z", timezone: "Asia/Ho_Chi_Minh",
        filters: { ...Object.fromEntries(url.searchParams), threshold: Number(url.searchParams.get("threshold")) },
        paid_revenue_vnd: 0, paid_orders: 0, subtotal_vnd: 0, discount_vnd: 0,
        shipping_vnd: 0, total_orders: 0, cancelled_orders: 0, cancellation_rate_pct: null,
        revenue_by_method: [], revenue_series: [], orders_by_status: {},
        top_products: [], issued_vouchers: 0, used_vouchers: 0, paid_voucher_discount_vnd: 0,
        voucher_performance: [], staff_performance: [],
        total_on_hand: 5, total_reserved: 2, low_stock_skus: 1, out_of_stock_skus: 0,
        low_stock_items: [stock],
      } });
    if (url.pathname === "/api/v1/staff/inventory") {
      requests.push(url);
      return route.fulfill({ json: [stock], headers: { "X-Total-Count": "1" } });
    }
    if (url.pathname === "/api/v1/admin/inventory/movements")
      return route.fulfill({ json: { items: [], total: 0, page: 1, page_size: 20 } });
    return route.fulfill({ status: 404, json: { message: "Not mocked" } });
  });

  await page.goto(office + "/admin/reports");
  await page.getByLabel("Ngưỡng tồn thấp").fill("5");
  await page.getByRole("button", { name: "Áp dụng bộ lọc" }).click();
  await expect(page.getByText(/Ngưỡng sắp hết: 5/)).toBeVisible();
  await page.getByRole("link", { name: "Mở danh sách tồn thấp" }).click();
  await expect(page).toHaveURL(office + "/admin/inventory?tab=stock");
  await expect(page.getByLabel("Trạng thái tồn")).toHaveValue("LOW_STOCK");
  await expect(page.getByLabel("Ngưỡng sắp hết")).toHaveValue("5");
  await expect.poll(() => requests.some(url =>
    url.searchParams.get("stock_status") === "LOW_STOCK" &&
    url.searchParams.get("threshold") === "5"
  )).toBeTruthy();

  await page.getByLabel("Trạng thái tồn").selectOption("IN_STOCK");
  await expect(page.getByLabel("Trạng thái tồn")).toHaveValue("IN_STOCK");
  await expect.poll(() => requests.some(url =>
    url.searchParams.get("stock_status") === "IN_STOCK"
  )).toBeTruthy();
  await page.getByRole("button", { name: "Biến động", exact: true }).click();
  await expect(page).toHaveURL(office + "/admin/inventory?tab=movements");

  await page.getByRole("link", { name: "Báo cáo", exact: true }).click();
  await page.getByRole("link", { name: "SKU-TEST", exact: true }).click();
  await expect(page).toHaveURL(office + "/admin/inventory?tab=stock");
  await expect(page.getByLabel("Tìm SKU, mã vạch hoặc tên")).toHaveValue("SKU-TEST");
  await expect(page.getByLabel("Trạng thái tồn")).toHaveValue("");
  await page.getByLabel("Tìm SKU, mã vạch hoặc tên").fill("Mũ");
  await expect(page.getByLabel("Tìm SKU, mã vạch hoặc tên")).toHaveValue("Mũ");
  expect(errors).toEqual([]);
});

const admin = { id: "admin-test", role: "ADMIN", status: "ACTIVE", username: "admin", employee_code: "QT-000001" };
const emptyPage = { items: [], total: 0, page: 1, page_size: 20 };

test("voucher publishing waits for a saved public draft and a fresh program", async ({ page }) => {
  const path = "/api/v1/admin/voucher-releases/r1";
  const rule = { discount_type: "FIXED", discount_value: 10000 };
  const program = { ...rule, id: "p1", program_code: "KM-000001", name: "Mùa hè", version: 1, scope_type: "ALL" };
  let release = {
    id: "r1", program_id: "p1", title: "Đợt một", release_code: "PH-000001", status: "DRAFT",
    channel: "PUBLIC", quota: 8, issued_count: 0, assigned_staff_id: null, version: 1,
    starts_at: "2026-01-01T00:00:00Z", ends_at: "2099-12-30T00:00:00Z",
    rule_snapshot: rule, scope_snapshot: { scope_type: "ALL" },
  };
  const publishes: { key: string; body: unknown }[] = [];
  let finishRead!: () => void;
  const delayedProgram = new Promise<void>(resolve => { finishRead = resolve; });
  let readingAfterSave = false;
  let lastReadVersion = 0;

  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname === "/api/v1/internal/me") return route.fulfill({ json: admin });
    if (pathname === "/api/v1/admin/voucher-releases")
      return route.fulfill({ json: { ...emptyPage, total: 1, items: [release] } });
    if (pathname === "/api/v1/admin/staff" || pathname === path + "/recipients")
      return route.fulfill({ json: emptyPage });
    if (pathname === "/api/v1/admin/voucher-programs/p1") {
      if (release.version === 3) {
        readingAfterSave = true;
        await delayedProgram;
      }
      return route.fulfill({ json: program });
    }
    if (pathname === path && request.method() === "PATCH") {
      const patch = request.postDataJSON();
      if (patch.version !== release.version) return route.fulfill({ status: 409, json: {} });
      release = { ...release, ...patch, version: release.version + 1 };
      return route.fulfill({ json: release });
    }
    if (pathname === path) {
      lastReadVersion = release.version;
      return route.fulfill({ json: release });
    }
    if (pathname === path + "/publish") {
      publishes.push({ key: request.headers()["idempotency-key"], body: request.postDataJSON() });
      release = { ...release, status: "ACTIVE", version: release.version + 1 };
      return route.fulfill({ json: release });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const publish = button("Xác nhận phát hành");
  const edit = button("Sửa nháp");
  const channel = page.locator('select[name="channel"]');
  const quota = page.locator('input[name="quota"]');
  await page.goto(office + "/admin/vouchers/releases/r1");
  await expect(publish).toBeEnabled();
  await edit.click();
  await expect(publish).toBeDisabled();
  await channel.selectOption("TARGETED");
  await quota.fill("1");
  await expect(publish).toBeDisabled();
  page.once("dialog", dialog => dialog.dismiss());
  await button("Hủy sửa").click();
  await expect(quota).toHaveValue("1");
  page.once("dialog", dialog => dialog.accept());
  await button("Hủy sửa").click();
  await expect(publish).toBeEnabled();
  await edit.click();
  await expect(quota).toHaveValue("8");
  await channel.selectOption("TARGETED");
  await quota.fill("1");
  await button("Lưu nháp").click();
  await expect(page.getByRole("button", { name: /Phát hành tặng riêng/ })).toBeDisabled();
  await expect(publish).toHaveCount(0);
  expect(release).toMatchObject({ channel: "TARGETED", quota: 1, version: 2 });

  await edit.click();
  await channel.selectOption("PUBLIC");
  await quota.fill("3");
  await button("Lưu nháp").click();
  try {
    await expect.poll(() => readingAfterSave && lastReadVersion === 3).toBeTruthy();
    await expect(publish).toBeDisabled();
    await expect(button("Hủy sửa")).toBeDisabled();
    expect(publishes).toHaveLength(0);
  } finally {
    finishRead();
  }

  const dialog = page.getByRole("dialog");
  await publish.click();
  await expect(dialog.locator("dl div").filter({ hasText: "Hạn mức" }).locator("dd")).toHaveText("3");
  // A second operator changed the program after the confirmation appeared.
  program.version += 1;
  await button("Xác nhận").click();
  await expect(dialog).toContainText("Dữ liệu đã thay đổi");
  await expect(button("Xác nhận")).toBeDisabled();
  expect(publishes).toHaveLength(0);
  await dialog.getByRole("button", { name: "Đóng" }).first().click();
  await publish.click();
  await button("Xác nhận").click();
  await expect(dialog).toHaveCount(0);
  await expect(button("Tạm dừng cấp mới")).toBeVisible();
  expect(publishes).toEqual([{ key: "admin-publish-r1-v3", body: { version: 3, customer_ids: [] } }]);
  expect(release).toMatchObject({ status: "ACTIVE", channel: "PUBLIC", quota: 3 });
});

for (const statusFirst of [false, true]) {
  test("email filters apply together and survive detail navigation, status " + (statusFirst ? "first" : "last"), async ({ page }) => {
    await page.setViewportSize({ width: statusFirst ? 390 : 1440, height: 900 });
    const list = "/api/v1/admin/email-outbox";
    const requests: Record<string, string>[] = [];
    const delivery = {
      id: "mail-1", recipient: "customer@example.invalid", status: "FAILED_PERMANENT",
      event_type: "ORDER_PAYMENT_SUCCEEDED", attempt_count: 1,
      created_at: "2026-12-29T03:00:00Z", next_attempt_at: "2026-12-29T03:01:00Z",
    };
    await page.route("**/api/v1/**", route => {
      const url = new URL(route.request().url());
      if (url.pathname === "/api/v1/internal/me") return route.fulfill({ json: admin });
      if (url.pathname === list) {
        requests.push(Object.fromEntries(url.searchParams));
        return route.fulfill({ json: {
          items: [delivery], total: 21, page: Number(url.searchParams.get("page")), page_size: 20,
        } });
      }
      if (url.pathname === list + "/mail-1") return route.fulfill({ json: delivery });
      if (url.pathname === list + "/mail-1/attempts") return route.fulfill({ json: emptyPage });
      return route.fulfill({ status: 404, json: {} });
    });
    const home = office + "/admin/email-outbox";
    const form = page.locator(".ops-filter-form");
    const code = form.locator('[name="code"]');
    const event = form.locator('[name="event"]');
    const status = form.getByRole("combobox");
    const since = form.locator('[name="since"]');
    const until = form.locator('[name="until"]');
    const apply = form.getByRole("button", { name: "Áp dụng bộ lọc" });
    const reset = form.getByRole("button", { name: "Bỏ lọc" });
    const row = page.locator(".admin-live-list-item").first();
    await page.goto(home + "?page=2");
    await expect(row).toBeVisible();
    const before = requests.length;
    if (statusFirst) await status.selectOption(delivery.status);
    await code.fill("VA-000123");
    await event.fill(delivery.event_type);
    await since.fill("2026-12-29T09:15");
    await until.fill("2026-12-28T12:45");
    if (!statusFirst) await status.selectOption(delivery.status);
    await apply.click();
    await expect(form.getByRole("alert")).toBeVisible();
    expect(requests).toHaveLength(before);
    await expect(page).toHaveURL(home + "?page=2");
    await until.fill("2026-12-30T12:45");
    await apply.click();
    const query = {
      page: "1", page_size: "20", related_code: "VA-000123",
      event_type: delivery.event_type, status: delivery.status,
      since: "2026-12-29T02:15:00.000Z", until: "2026-12-30T05:45:00.000Z",
    };
    await expect.poll(() => requests.slice(before)).toEqual([query]);
    await page.getByRole("button", { name: "Sau", exact: true }).click();
    await expect.poll(() => requests.at(-1)).toEqual({ ...query, page: "2" });
    const secondPage = page.url();
    await row.click();
    await expect(page.getByRole("heading", { name: "Chi tiết lần gửi" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Thử lại lần gửi" })).toHaveCount(0);
    if (statusFirst) await page.getByRole("link", { name: /Danh sách email/ }).click();
    else await page.goBack();
    await expect(page).toHaveURL(secondPage);
    await expect(code).toHaveValue("VA-000123");
    await expect(event).toHaveValue(delivery.event_type);
    await expect(status).toHaveValue(delivery.status);
    await expect(since).toHaveValue("2026-12-29T09:15");
    await expect(until).toHaveValue("2026-12-30T12:45");
    await apply.click();
    await expect(page).not.toHaveURL(/page=2/);
    await expect(page.getByText("1/2 · 21 kết quả")).toBeVisible();
    await expect.poll(() => requests.at(-1)).toEqual(query);
    await reset.click();
    await expect(page).toHaveURL(home);
    await expect.poll(() => requests.at(-1)).toEqual({ page: "1", page_size: "20" });
    await code.fill("PH-000001");
    await status.selectOption("OUTCOME_UNKNOWN");
    await reset.click();
    for (const input of [code, event, status, since, until]) await expect(input).toHaveValue("");
  });
}

test("both catalog tabs keep the menu, title and sign-out within the viewport", async ({ page }) => {
  await page.route("**/api/v1/**", route => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/internal/me") return route.fulfill({ json: admin });
    if (path === "/api/v1/admin/categories" || path === "/api/v1/admin/brands")
      return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: {} });
  });
  const menu = page.getByRole("button", { name: "Mở menu" });
  const logout = page.getByRole("button", { name: "Đăng xuất", exact: true });
  const title = page.locator(".admin-breadcrumb strong");
  await page.goto(office + "/admin/catalog");
  await expect(title).toHaveText("Danh mục & thương hiệu");
  await page.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const tab of ["Danh mục", "Thương hiệu"]) {
      const button = page.getByRole("button", { name: tab, exact: true });
      await button.click();
      await expect(button).toHaveAttribute("aria-pressed", "true");
      await expect(logout).toBeInViewport({ ratio: 1 });
      await expect(title).toBeInViewport({ ratio: 1 });
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if (width <= 900) {
        await expect(menu).toBeInViewport({ ratio: 1 });
        await menu.click();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
        await page.keyboard.press("Escape");
        await expect(menu).toBeFocused();
      }
    }
  }
});
