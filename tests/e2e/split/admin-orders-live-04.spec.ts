import { expect as baseExpect, test, type BrowserContext, type Page } from "@playwright/test";

test.describe.configure({ timeout: 120_000 });
const expect = baseExpect.configure({ timeout: 20_000 });
const office = "http://127.0.0.1:5280";
const orders = "/api/v1/admin/orders";
const customers = "/api/v1/admin/customers";
const staff = "/api/v1/admin/staff";
const customer = {
  id: "customer-1", customer_code: "KH-000001", username: "kh-test", full_name: "Khách kiểm thử",
  email: "customer@example.invalid", email_verified: true, phone: "0900000000",
  status: "ACTIVE", version: 1, last_login_at: null, created_at: "2026-12-29T01:00:00Z",
};
const member = {
  id: "staff-21", employee_code: "NV-000021", full_name: "Nhân viên thứ 21", username: "staff-21",
  role: "STAFF", status: "ACTIVE",
};
const base = {
  id: "order-21", number: "VA-000021", version: 3,
  status: "SHIPPING", payment_method: "cod", payment_status: "PENDING",
  recipient: { full_name: "Khách kiểm thử", phone: "0900000000" },
  shipping_address: { street_address: "Địa chỉ kiểm thử", province_name: "Đà Nẵng", ward_name: "", note: "Giao ban ngày" },
  created_at: "2026-12-29T08:00:00Z", subtotal: 300000, discount_amount: 20000, shipping_fee: 10000, total: 290000,
  email: "customer@example.invalid", customer_id: customer.id, paid_at: null as string | null,
  assigned_staff_id: null as string | null, settled_payment_id: null as string | null, payment_deadline: "",
  stripe_mode: null as string | null, voucher_snapshot: null, checkout_eligible: false, cancel_eligible: false,
  items: [{ variant_id: "variant-1", sku: "SKU-TEST", product_name: "Mũ kiểm thử", product_slug: "mu-kiem-thu", color: "Đen", size: "M", unit_list_price: 100000, unit_price: 100000, quantity: 3, line_total: 300000, image: "" }],
  history: [] as Record<string, unknown>[],
  payments: [] as Record<string, unknown>[],
  refunds: [],
};
type Fixture = typeof base;
type Write = { path: string; body: Record<string, unknown> };
function pageOf<T>(items: T[], page = 1, page_size = 20, total = items.length) {
  return { items, page, page_size, total };
}

async function setup(page: Page, overrides: Partial<Fixture> = {}) {
  let order = structuredClone({ ...base, ...overrides });
  let profile = { ...customer };
  let conflict = false;
  let expired = false;
  const writes: Write[] = [];
  const reads: string[] = [];
  await page.route("**/api/v1/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname;
    const n = Number(url.searchParams.get("page") ?? 1);
    const q = url.searchParams.get("q") ?? "";
    if (request.method() === "GET") reads.push(path + url.search);
    if (expired) return route.fulfill({ status: 401 });
    if (path === "/api/v1/internal/me") return route.fulfill({ json: { id: "admin-1", role: "ADMIN", status: "ACTIVE", username: "admin", full_name: "Admin kiểm thử", employee_code: "QT-000001" } });
    if (path === orders && request.method() === "GET") {
      const items = q === "not-found" ? [] : q ? [order] : n === 1 ? [{ ...order, id: "order-1", number: "VA-000001" }] : [order];
      return route.fulfill({ json: pageOf(items, n, 20, q ? items.length : 21) });
    }
    if (path === orders + "/" + order.id && request.method() === "GET") return route.fulfill({ json: order });
    if (path === customers && request.method() === "GET") return route.fulfill({ json: pageOf([profile], n) });
    if (path === customers + "/" + profile.id + "/orders") return route.fulfill({ json: pageOf([order], n) });
    if (path === customers + "/" + profile.id && request.method() === "GET") return route.fulfill({ json: profile });
    if (path === staff) return route.fulfill({ json: pageOf(n === 1 ? [{ ...member, id: "staff-1", employee_code: "NV-000001", full_name: "Nhân viên thứ nhất" }] : n === 2 ? [{ ...member, id: "staff-11", employee_code: "NV-000011", full_name: "Nhân viên thứ 11" }] : [member], n, 10, 21) });
    if (path === staff + "/" + member.id) return route.fulfill({ json: member });
    if (path === "/api/v1/admin/email-outbox") return route.fulfill({ json: pageOf([{ id: "email-1", recipient: "customer@example.invalid", status: "FAILED_PERMANENT", attempt_count: 2, created_at: base.created_at, accepted_at: null, last_error_code: "TEST" }]) });
    if (["POST", "PATCH"].includes(request.method())) {
      const body = request.postData() ? request.postDataJSON() : {};
      writes.push({ path, body });
      if (conflict) {
        conflict = false;
        order = { ...order, version: order.version + 1 };
        return route.fulfill({ status: 409, json: { detail: "VERSION_CONFLICT" } });
      }
      if (path.endsWith("/assignment")) order = { ...order, assigned_staff_id: body.staff_id, version: order.version + 1 };
      if (path.endsWith("/transitions")) order = { ...order, status: body.to_status, version: order.version + 1 };
      if (path.endsWith("/cancel")) order = { ...order, status: "CANCELLED", cancel_eligible: false, version: order.version + 1 };
      if (path.endsWith("/cod-confirmation")) order = { ...order, payment_status: "SUCCEEDED", paid_at: base.created_at, settled_payment_id: "payment-cod", version: order.version + 1, payments: [{ id: "payment-cod", transaction_code: "GD-000001", status: "SUCCEEDED", provider: "COD", payment_mode: "LIVE", expected_amount: order.total, paid_amount: order.total, paid_at: base.created_at, created_at: base.created_at, review_required: false }] };
      if (path.endsWith("/delivery-failures")) order = { ...order, version: order.version + 1, history: [{ event_kind: body.action === "RETURN" ? "RETURN_REQUESTED" : "REDELIVERY", status: "SHIPPING", actor_type: "INTERNAL", at: base.created_at, reason: body.reason }] };
      if (path.endsWith("/return-inspection")) order = { ...order, status: "RETURNED", version: order.version + 1, history: [{ event_kind: "RETURN_RECEIVED", status: "RETURNED", at: base.created_at, actor_type: "INTERNAL", reason: body.reason, details: { received: body.received, sellable: body.sellable } }, ...order.history] };
      if (path === customers + "/" + profile.id) {
        profile = { ...profile, status: body.status, version: profile.version + 1 };
        return route.fulfill({ json: profile });
      }
      return route.fulfill({ json: order });
    }
    return route.fulfill({ status: 404 });
  });
  return { writes, reads, conflict: () => { conflict = true; }, expire: () => { expired = true; } };
}

async function openOrder(page: Page) {
  await page.goto(office + "/admin/orders/" + base.id);
  await expect(page.getByRole("heading", { name: base.number })).toBeVisible();
}
async function confirmReason(page: Page, text = "Kiểm thử cô lập") {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel(/^Lý do/).fill(text);
  await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(dialog).toBeHidden();
}

test("orders use server pagination/search, assignment confirmation and version conflict", async ({ page }) => {
  const state = await setup(page);
  await page.goto(office + "/admin/orders");
  await page.getByRole("button", { name: "Sau", exact: true }).click();
  await page.getByRole("link", { name: /VA-000021/ }).click();
  await expect(page.getByRole("heading", { name: base.number })).toBeVisible();
  await page.getByRole("button", { name: "Phân công", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Sau" }).click();
  await dialog.getByRole("button", { name: "Sau" }).click();
  await dialog.getByRole("button", { name: /NV-000021/ }).click();
  await dialog.getByRole("button", { name: "Hủy bỏ" }).click();
  expect(state.writes).toHaveLength(0);
  await expect(page.getByRole("button", { name: "Phân công", exact: true })).toBeFocused();
  await page.getByRole("button", { name: "Phân công", exact: true }).click();
  await dialog.getByLabel("Tìm nhân viên đang hoạt động").fill("Nhân viên");
  await expect.poll(() => state.reads.some(s => s.startsWith(staff + "?") && s.includes("q=Nh"))).toBeTruthy();
  await dialog.getByRole("button", { name: "Sau" }).click();
  await dialog.getByRole("button", { name: "Sau" }).click();
  await dialog.getByRole("button", { name: /NV-000021/ }).click();
  state.conflict();
  await confirmReason(page);
  await expect(page.getByText(/Dữ liệu đã thay đổi/)).toBeVisible();
  await page.getByRole("button", { name: "Phân công", exact: true }).click();
  await dialog.getByRole("button", { name: "Sau" }).click();
  await dialog.getByRole("button", { name: "Sau" }).click();
  await dialog.getByRole("button", { name: /NV-000021/ }).click();
  await confirmReason(page);
  await expect(page.getByText("NV-000021 · Nhân viên thứ 21", { exact: true })).toBeVisible();
  expect(state.writes.map(w => w.body.version)).toEqual([3, 4]);
  await page.getByLabel("Tìm đơn hàng").fill("not-found");
  await expect(page.getByText("Không có đơn khớp bộ lọc.")).toBeVisible();
  expect(page.url()).not.toContain("not-found");
  await page.reload();
  await expect(page.getByRole("heading", { name: base.number })).toBeVisible();
});

for (const collectFirst of [true, false]) {
  test(`COD ${collectFirst ? "thu trước" : "giao xong trước"}: hai thao tác riêng`, async ({ page }) => {
    const state = await setup(page);
    await openOrder(page);
    async function collect() {
      await page.getByRole("button", { name: "Xác nhận thu COD" }).click();
      const dialog = page.getByRole("dialog");
      const amount = dialog.getByLabel("Số tiền thực nhận (VND)");
      await amount.fill("1");
      await expect(dialog.getByRole("button", { name: "Xác nhận", exact: true })).toBeDisabled();
      await amount.fill(String(base.total));
      await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
      await expect(dialog).toBeHidden();
      await expect(page.getByRole("button", { name: "Xác nhận thu COD" })).toHaveCount(0);
    }
    async function complete() {
      await page.getByRole("button", { name: "Hoàn thành", exact: true }).click();
      await confirmReason(page);
    }
    if (collectFirst) { await collect(); await complete(); } else {
      await complete();
      await expect(page.getByText(/Cần thu COD:/)).toBeVisible();
      await collect();
    }
    expect(state.writes.filter(w => w.path.endsWith("/cod-confirmation"))).toHaveLength(1);
    expect(state.writes.filter(w => w.path.endsWith("/transitions"))).toHaveLength(1);
    await page.reload();
    await expect(page.getByRole("heading", { name: base.number })).toBeVisible();
    await expect(page.getByRole("button", { name: "Xác nhận thu COD" })).toHaveCount(0);
  });
}

test("shipping failure and return inspection use exact variant quantities", async ({ page }) => {
  const state = await setup(page);
  await openOrder(page);
  await page.getByRole("button", { name: "Giao thất bại" }).click();
  await page.getByRole("dialog").getByLabel("Hướng xử lý").selectOption("RETURN");
  await confirmReason(page);
  await expect(page.getByRole("button", { name: "Hoàn thành", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Xác nhận thu COD" })).toHaveCount(0);
  await page.getByRole("button", { name: "Kiểm tra hàng hoàn" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nhận lại SKU-TEST").fill("2");
  await dialog.getByLabel("Bán được SKU-TEST").fill("3");
  await dialog.getByLabel(/^Lý do/).fill("Kiểm hàng");
  await expect(dialog.getByRole("button", { name: "Xác nhận", exact: true })).toBeDisabled();
  await dialog.getByLabel("Bán được SKU-TEST").fill("1");
  await expect(dialog.getByText("Thiếu 1 · Hỏng 1 · Nhập kho 1")).toBeVisible();
  await confirmReason(page);
  expect(state.writes[1].body).toMatchObject({ received: { "variant-1": 2 }, sellable: { "variant-1": 1 }, version: 4 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Biên nhận hàng hoàn" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Kiểm tra hàng hoàn" })).toHaveCount(0);
});

test("unresolved Stripe blocks fulfillment and shows reconciliation and email evidence", async ({ page }) => {
  await setup(page, {
    status: "CONFIRMED", payment_method: "stripe", payment_status: "REVIEW_REQUIRED",
    payments: [{ id: "payment-1", transaction_code: "GD-000002", provider: "STRIPE", payment_mode: "TEST", status: "PROCESSING", expected_amount: 290000, paid_amount: null, review_required: true, created_at: base.created_at }],
  });
  await openOrder(page);
  await expect(page.getByText("Thanh toán cần đối soát. Chưa thể tiếp tục giao hàng.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Đang chuẩn bị", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Đối soát giao dịch" })).toBeVisible();
  await expect(page.getByText("Gửi thất bại", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /hoàn tiền/i })).toHaveCount(0);
});

test("customer history returns to the same profile and lock requires confirmation", async ({ page }) => {
  const state = await setup(page);
  await page.goto(office + "/admin/customers/" + customer.id);
  await expect(page.getByRole("heading", { name: customer.full_name })).toBeVisible();
  await page.getByRole("link", { name: /VA-000021/ }).click();
  await expect(page.getByRole("heading", { name: base.number })).toBeVisible();
  await page.getByRole("link", { name: "← Hồ sơ khách" }).click();
  await expect(page.getByRole("heading", { name: customer.full_name })).toBeVisible();
  await page.getByRole("button", { name: "Khóa tài khoản", exact: true }).click();
  await page.keyboard.press("Escape");
  expect(state.writes).toHaveLength(0);
  await page.getByRole("button", { name: "Khóa tài khoản", exact: true }).click();
  await confirmReason(page);
  await expect(page.getByRole("button", { name: "Mở khóa tài khoản" })).toBeVisible();
  await expect(page.getByRole("link", { name: /VA-000021/ })).toBeVisible();
  await page.getByRole("button", { name: "Mở khóa tài khoản" }).click();
  await confirmReason(page);
  expect(state.writes.map(w => w.body.status)).toEqual(["SUSPENDED", "ACTIVE"]);
});

test("order list/detail at 320, 390, 768, and 1440 px and expired session", async ({ page }) => {
  const state = await setup(page);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    await page.goto(office + "/admin/orders");
    await expect(page.getByRole("link", { name: /VA-000001/ })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await openOrder(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (width < 1050) {
      await expect(page.getByRole("link", { name: "← Danh sách" })).toBeVisible();
      await page.getByRole("link", { name: "← Danh sách" }).click();
      await expect(page.getByRole("link", { name: /VA-000001/ })).toBeVisible();
    }
  }
  state.expire();
  await page.reload();
  await expect(page).toHaveURL(office + "/login");
  await expect(page.getByText(base.number)).toHaveCount(0);
});


const adminSession = { id: "admin-1", role: "ADMIN", status: "ACTIVE", username: "admin", full_name: "Admin kiểm thử", employee_code: "QT-000001" };
const staffSession = { ...adminSession, role: "STAFF", employee_code: "NV-000001" };

// All tabs in the context see the same server-side session. Delaying /me
// after capturing its result also permits testing a superseded response.
async function sharedSession(context: BrowserContext) {
  let user: typeof adminSession | null = adminSession;
  const reads = new Map<Page, number>();
  const held = new Map<Page, Promise<void>>();
  await context.route("**/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const tab = route.request().frame().page();
    if (path === "/api/v1/internal/me") {
      reads.set(tab, (reads.get(tab) ?? 0) + 1);
      const snapshot = user;
      await held.get(tab);
      try {
        if (snapshot) await route.fulfill({ json: snapshot });
        else await route.fulfill({ status: 401 });
      } catch {
        // The client may abort this deliberately delayed, superseded read.
      }
      return;
    }
    if (path === "/api/v1/internal/auth/logout") {
      user = null;
      return route.fulfill({ status: 204 });
    }
    if (path === "/api/v1/internal/auth/login") {
      user = staffSession;
      return route.fulfill({ json: user });
    }
    if (!user) return route.fulfill({ status: 401 });
    if (path.startsWith("/api/v1/admin/") && user.role !== "ADMIN") return route.fulfill({ status: 403 });
    if (path === customers) return route.fulfill({ json: pageOf([customer]) });
    if (path === customers + "/" + customer.id) return route.fulfill({ json: customer });
    if (path === customers + "/" + customer.id + "/orders") return route.fulfill({ json: pageOf([base]) });
    if (path === "/api/v1/staff/orders") return route.fulfill({ json: pageOf([]) });
    return route.fulfill({ status: 404 });
  });
  return {
    reads,
    setUser(next: typeof adminSession | null) { user = next; },
    hold(tab: Page) {
      let release!: () => void;
      const promise = new Promise<void>(resolve => { release = resolve; });
      held.set(tab, promise);
      return () => {
        if (held.get(tab) === promise) held.delete(tab);
        release();
      };
    },
  };
}

async function openCustomerDraft(page: Page) {
  await page.goto(office + "/admin/customers/" + customer.id);
  await expect(page.getByRole("heading", { name: customer.full_name })).toBeVisible();
  await page.getByRole("button", { name: "Khóa tài khoản", exact: true }).click();
  await page.getByRole("dialog").getByLabel("Lý do").fill("Bản nháp chưa gửi");
}

async function expectPrivacyGate(page: Page) {
  await expect(page.locator(".internal-session-content")).toHaveAttribute("data-session-blocked", "");
  await expect(page.locator(".admin-shell")).toBeHidden();
  await expect(page.locator(".internal-session-content dialog")).toBeHidden();
  await expect(page.getByText(customer.email, { exact: true }).first()).toBeHidden();
}

test("an interrupted sign-out stays locked in every tab until a confirmed retry", async ({ page, context }) => {
  await sharedSession(context);
  await openCustomerDraft(page);
  const other = await context.newPage();
  await other.goto(office + "/admin/customers");
  await other.route("**/internal/auth/logout", route => route.fulfill({ status: 503 }), { times: 1 });
  await other.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  for (const tab of [other, page]) {
    await expect(tab.getByRole("dialog", { name: "Chưa thể đăng xuất" })).toBeVisible();
    await tab.evaluate(() => {
      window.dispatchEvent(new Event("online"));
      window.dispatchEvent(new Event("focus"));
    });
    await expectPrivacyGate(tab);
    await expect(tab).not.toHaveURL(office + "/login");
  }
  await other.reload();
  await expectPrivacyGate(other);
  await other.getByRole("button", { name: "Thử đăng xuất lại" }).click();
  for (const tab of [other, page]) {
    await expect(tab).toHaveURL(office + "/login");
    await expect(tab.locator(".admin-shell, dialog")).toHaveCount(0);
  }
});

test("a late storage update after a logout broadcast verifies the session before unlocking", async ({ page, context }) => {
  const session = await sharedSession(context);
  await openCustomerDraft(page);
  const other = await context.newPage();
  await other.goto(office + "/admin/customers");
  await expect(other.locator(".admin-shell")).toBeVisible();
  const key = "veloaxis:backoffice:signout-pending";
  // This tab still sees the marker when the success signal reaches it.
  await other.evaluate(marker => localStorage.setItem(marker, "1"), key);
  session.setUser(null);
  await other.evaluate(() => {
    const channel = new BroadcastChannel("veloaxis:backoffice:changed");
    channel.postMessage("changed");
    channel.close();
  });
  await expect(page.getByRole("dialog", { name: "Chưa thể đăng xuất" })).toBeVisible();
  const before = session.reads.get(page) ?? 0;
  const release = session.hold(page);
  try {
    await other.evaluate(marker => localStorage.removeItem(marker), key);
    await expect.poll(() => session.reads.get(page) ?? 0).toBeGreaterThan(before);
    await expectPrivacyGate(page);
  } finally { release(); }
  await expect(page).toHaveURL(office + "/login");
  await expect(page.locator(".admin-shell, dialog")).toHaveCount(0);
});

test("retrying a failed logout never signs out a newly identified Staff account", async ({ context, page }) => {
  const session = await sharedSession(context);
  let attempts = 0;
  await page.route("**/internal/auth/logout", route => {
    attempts++;
    return route.abort("internetdisconnected");
  });
  await page.goto(office + "/admin/customers");
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expectPrivacyGate(page);
  session.setUser(staffSession);
  await page.getByRole("button", { name: "Thử đăng xuất lại" }).click();
  await expect(page).toHaveURL(office + "/staff");
  expect(attempts).toBe(1);
  await expect(page.locator(".admin-shell")).toHaveCount(0);
});

test("a failed session check keeps a hidden draft only for the same active Admin", async ({ page, context }) => {
  const session = await sharedSession(context);
  await openCustomerDraft(page);
  for (const expired of [false, true]) {
    await page.route("**/internal/me", route => route.fulfill({ status: 503 }), { times: 1 });
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByRole("dialog", { name: "Chưa thể xác minh phiên" })).toBeVisible();
    await expectPrivacyGate(page);
    if (expired) session.setUser(null);
    await page.getByRole("button", { name: "Thử lại", exact: true }).click();
    if (expired) {
      await expect(page).toHaveURL(office + "/login");
      await expect(page.locator("dialog")).toHaveCount(0);
    } else {
      await expect(page.getByRole("dialog").getByLabel("Lý do")).toHaveValue("Bản nháp chưa gửi");
    }
  }
});

test("P0: logout in another tab masks private data and removes old dialogs/cache before login", async ({ page, context }) => {
  const session = await sharedSession(context);
  await openCustomerDraft(page);
  const other = await context.newPage();
  await other.goto(office + "/admin/customers");
  await expect(other.getByRole("link", { name: /KH-000001/ })).toBeVisible();
  const previous = session.reads.get(page) ?? 0;
  const release = session.hold(page);
  try {
    const logout = other.waitForResponse(r => r.url().endsWith("/internal/auth/logout"));
    await other.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    expect((await logout).status()).toBe(204);
    await expect(other).toHaveURL(office + "/login");
    // Signal received without waiting 30 seconds or reloading the old tab.
    await expect.poll(() => session.reads.get(page) ?? 0).toBeGreaterThan(previous);
    await page.bringToFront();
    await expectPrivacyGate(page);
  } finally { release(); }
  await expect(page).toHaveURL(office + "/login");
  await expect(page.locator("dialog")).toHaveCount(0);
  await expect(page.getByText(customer.email, { exact: true })).toHaveCount(0);
});

test("P0: recheck on restored old tab after Admin becomes Staff, even with fresh cached identity", async ({ page, context }) => {
  const session = await sharedSession(context);
  await openCustomerDraft(page);
  const other = await context.newPage();
  await other.goto(office + "/admin/customers");
  await expect(other.getByRole("link", { name: /KH-000001/ })).toBeVisible();
  const previous = session.reads.get(page) ?? 0;
  session.setUser(staffSession);
  const release = session.hold(page);
  try {
    await page.bringToFront();
    // Exercise BFCache restore as well as the real foreground event.
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await expect.poll(() => session.reads.get(page) ?? 0).toBeGreaterThan(previous);
    await expectPrivacyGate(page);
  } finally { release(); }
  await expect(page).toHaveURL(office + "/staff");
  await expect(page.getByRole("heading", { name: "Không gian vận hành" })).toBeVisible();
  await expect(page.locator(".admin-shell, dialog")).toHaveCount(0);
  await expect(page.getByText(customer.email, { exact: true })).toHaveCount(0);
});

test("P0: same Admin returns within 30 seconds; slow verification hides but preserves the unfinished form", async ({ page, context }) => {
  const session = await sharedSession(context);
  await openCustomerDraft(page);
  const other = await context.newPage();
  await other.goto(office + "/admin/customers");
  await expect(other.getByRole("link", { name: /KH-000001/ })).toBeVisible();
  const previous = session.reads.get(page) ?? 0;
  const release = session.hold(page);
  try {
    await page.bringToFront();
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect.poll(() => session.reads.get(page) ?? 0).toBeGreaterThan(previous);
    await expectPrivacyGate(page);
  } finally { release(); }
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByLabel("Lý do")).toHaveValue("Bản nháp chưa gửi");
  await page.getByRole("dialog").getByRole("button", { name: "Hủy bỏ" }).click();
  await expect(page.getByRole("heading", { name: customer.full_name })).toBeVisible();
});


test("P0: new Staff login in the second tab supersedes a slow obsolete session response", async ({ page, context }) => {
  const session = await sharedSession(context);
  await openCustomerDraft(page);
  const other = await context.newPage();
  await other.goto(office + "/admin/customers");
  await expect(other.getByRole("link", { name: /KH-000001/ })).toBeVisible();
  const before = session.reads.get(page) ?? 0;
  const releaseOld = session.hold(page);
  let releaseNew: (() => void) | undefined;
  try {
    await other.getByRole("button", { name: "Đăng xuất", exact: true }).click();
    await expect(other).toHaveURL(office + "/login");
    await expect.poll(() => session.reads.get(page) ?? 0).toBeGreaterThan(before);
    const beforeLogin = session.reads.get(page) ?? 0;
    releaseNew = session.hold(page);
    await other.locator('[name="username"]').fill("staff");
    await other.locator('[name="password"]').fill("fixture-only");
    await other.getByRole("button", { name: "Đăng nhập nội bộ" }).click();
    await expect(other).toHaveURL(office + "/staff");
    await expect.poll(() => session.reads.get(page) ?? 0).toBeGreaterThan(beforeLogin);
    await page.bringToFront();
    await expectPrivacyGate(page);
    releaseNew();
    await expect(page).toHaveURL(office + "/staff");
    releaseOld();
    await expect(page.getByRole("heading", { name: "Không gian vận hành" })).toBeVisible();
    await expect(page.locator(".admin-shell, dialog")).toHaveCount(0);
    await expect(page.getByText(customer.email, { exact: true })).toHaveCount(0);
  } finally {
    releaseNew?.();
    releaseOld();
  }
});

for (const scenario of [
  { method: "stripe", orderStatus: "PENDING_PAYMENT", orderLabel: "Chờ thanh toán", methodLabel: "Stripe" },
  { method: "cod", orderStatus: "COMPLETED", orderLabel: "Hoàn thành", methodLabel: "COD" },
]) {
  test(`P2: ${scenario.method} shows order and payment independently in list/detail on desktop and mobile`, async ({ page }, testInfo) => {
    const state = await setup(page, { status: scenario.orderStatus, payment_method: scenario.method, payment_status: "PENDING" });
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      await page.goto(office + "/admin/orders");
      const row = page.getByRole("link", { name: /VA-000001/ });
      const listBadges = row.locator(".admin-order-status-badges");
      const assertBadges = async (badges: ReturnType<Page["locator"]>) => {
        const orderPair = badges.locator(".admin-order-status-pair").filter({ hasText: "Đơn hàng:" });
        const paymentPair = badges.locator(".admin-order-status-pair").filter({ hasText: "Thanh toán:" });
        await expect(orderPair).toBeVisible();
        await expect(orderPair.locator(".admin-badge")).toHaveText(scenario.orderLabel);
        await expect(paymentPair).toBeVisible();
        await expect(paymentPair.locator(".admin-badge")).toHaveText("Chờ thanh toán");
        await expect(badges.getByText(scenario.methodLabel, { exact: true })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      };
      const evidence = async (screen: string) => {
        if (width === 320) return;
        const name = `${scenario.method}-${width}-${screen}.png`;
        const path = testInfo.outputPath(name);
        await page.screenshot({ path, animations: "disabled" });
        await testInfo.attach(name, { path, contentType: "image/png" });
      };
      await assertBadges(listBadges);
      await evidence("list");
      await openOrder(page);
      await assertBadges(page.locator(".admin-live-detail .admin-order-status-badges"));
      await evidence("detail");
    }
    expect(state.writes).toHaveLength(0);
  });
}
