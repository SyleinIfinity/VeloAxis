import { expect, test } from "@playwright/test";

test("Task 05 wallet sends status and page to API and retains whole-wallet counts", async ({
  page,
}) => {
  const calls: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/me")
      return route.fulfill({
        json: {
          id: "task05-customer",
          role: "CUSTOMER",
          username: "task05",
          full_name: "Khách mẫu",
          email: "task05@example.test",
          email_verified: true,
        },
      });
    if (url.pathname === "/api/v1/me/vouchers") {
      calls.push(url.search);
      const status = url.searchParams.get("status") ?? "AVAILABLE";
      const current = Number(url.searchParams.get("page") ?? 1);
      const total = status === "AVAILABLE" ? 21 : status === "EXPIRED" ? 1 : 0;
      const count = Math.min(20, Math.max(0, total - (current - 1) * 20));
      return route.fulfill({
        json: {
          items: Array.from({ length: count }, (_, i) => ({
            id: `${status}-${current}-${i}`,
            voucher_code: `VX-${current}-${i}`,
            release_id: "task05-release",
            title: `${status} trang ${current} số ${i + 1}`,
            channel: "TARGETED",
            status,
            starts_at: "2026-01-01T00:00:00Z",
            expires_at: "2031-01-01T00:00:00Z",
            order_id: null,
            rule: {
              discount_type: "FIXED",
              discount_value: 10000,
              min_spend_amount: 0,
              max_discount_amount: null,
            },
            scope: { scope_type: "ALL", scope_ids: [], items: [] },
          })),
          total,
          page: current,
          page_size: 20,
          counts: { AVAILABLE: 21, HELD: 0, USED: 0, EXPIRED: 1 },
        },
      });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto("http://127.0.0.1:5273/account/vouchers");
  await expect(
    page.getByRole("heading", { name: "Ví voucher", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Dùng được (21)" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(
    page.getByRole("heading", { name: "AVAILABLE trang 2 số 1", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Trang sau" })).toBeDisabled();
  await page.getByRole("button", { name: "Hết hạn (1)" }).click();
  await expect(
    page.getByRole("heading", { name: "EXPIRED trang 1 số 1", exact: true }),
  ).toBeVisible();
  expect(
    calls.some((q) => q.includes("status=AVAILABLE") && q.includes("page=2")),
  ).toBeTruthy();
  expect(
    calls.some((q) => q.includes("status=EXPIRED") && q.includes("page=1")),
  ).toBeTruthy();
});

const shop = "http://127.0.0.1:5273";
const me = {
  id: "buyer-A",
  username: "test",
  role: "CUSTOMER",
  full_name: "Khách A",
  phone: "",
  email_verified: true,
};
const empty = {
  items: [],
  page: 1,
  page_size: 20,
  total: 0,
  counts: { AVAILABLE: 0, HELD: 0, USED: 0, EXPIRED: 0 },
};
const rule = {
  discount_type: "FIXED",
  discount_value: 100000,
  min_spend_amount: 500000,
  max_discount_amount: null,
};
const scope = { scope_type: "ALL", scope_ids: [], items: [] };
const starts_at = "2026-01-01T00:00:00Z";

const orderId = (n: number) =>
  "b7835cdf-3059-4fcc-8cc3-" + String(n).padStart(12, "0");
function voucher(n: number, status = "AVAILABLE") {
  return {
    id: "wallet-" + n,
    release_id: "release-" + n,
    voucher_code: "VX-" + n,
    channel: "TARGETED",
    title: "Voucher số " + n,
    starts_at,
    expires_at: "2031-01-01T00:00:00Z",
    status,
    rule,
    scope,
    order_id: ["HELD", "USED"].includes(status) ? orderId(n) : null,
  };
}
function wallet(total: number, page = 1, page_size = 20) {
  const start = (page - 1) * page_size;
  return {
    total,
    page,
    page_size,
    counts: { ...empty.counts, AVAILABLE: total },
    items: Array.from(
      { length: Math.max(0, Math.min(page_size, total - start)) },
      (_, i) => voucher(start + i + 1),
    ),
  };
}

for (const width of [390, 1440]) {
  test(
    "wallet retries malformed JSON, preserves menus, titles and return path at " +
      width,
    async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      let body: unknown = [];
      let status = 200;
      await page.route("**/api/v1/**", (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === "/api/v1/me") return route.fulfill({ json: me });
        if (url.pathname === "/api/v1/me/vouchers") {
          expect(Object.fromEntries(url.searchParams)).toEqual({
            status: "AVAILABLE",
            page: "1",
            page_size: "20",
          });
          if (!status) return route.abort();
          return route.fulfill({ status, json: body });
        }
        return route.fulfill({ json: [] });
      });
      await page.goto(shop + "/promotions");
      await expect(page).toHaveTitle("Khuyến mãi | VeloAxis");
      await expect(
        page.getByRole("link", { name: "Xem sản phẩm", exact: true }),
      ).toBeInViewport();
      await page.getByRole("link", { name: "Ví voucher của tôi" }).click();
      const error = page.getByRole("alert");
      const retry = page.getByRole("button", { name: "Thử lại" });
      for (const malformed of [
        [],
        { items: [], total: 0, page: 1, page_size: 20 },
        { ...wallet(1), items: [{ ...voucher(1), rule: null }] },
        { ...wallet(1), items: [{ ...voucher(1), expires_at: "bad" }] },
        { ...empty, counts: { AVAILABLE: 0 } },
      ]) {
        body = malformed;
        await page.reload();
        await expect(error).toContainText("Chưa tải được ví voucher");
        await expect(page).toHaveTitle("Ví voucher | VeloAxis");
        await expect(
          page.getByRole("navigation", { name: "Menu tài khoản" }),
        ).toBeVisible();
        await expect(
          page.getByRole("link", { name: /Nhận thêm voucher/ }),
        ).toBeVisible();
      }
      for (const code of [503, 0]) {
        status = code;
        await page.goto(shop + "/account/vouchers");
        await expect(retry).toBeVisible();
      }
      body = empty;
      status = 200;
      await retry.click();
      await expect(page.getByText("Chưa có voucher ở mục này")).toBeVisible();
      await expect(
        page.locator(".voucher-wallet button").filter({ hasText: "(0)" }),
      ).toHaveCount(4);
      await page
        .getByRole("banner")
        .getByRole("link", { name: "Khuyến mãi" })
        .click();
      await expect(page).toHaveTitle("Khuyến mãi | VeloAxis");
      await page.goBack();
      await expect(page).toHaveTitle("Ví voucher | VeloAxis");
      status = 401;
      await page.reload();
      await expect(page).toHaveURL(/\/login/);
      expect(await page.evaluate(() => history.state.usr?.from)).toBe(
        "/account/vouchers",
      );
      expect(errors).toEqual([]);
    },
  );
}

test("wallet moves to the last valid page, preserves held and used orders and shares a complete checkout list", async ({
  page,
}) => {
  await page.clock.install();
  let ended = false;
  let fail = false;
  let selected: string | null = null;
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/me") return route.fulfill({ json: me });
    if (url.pathname === "/api/v1/me/vouchers") {
      const current = Number(url.searchParams.get("page"));
      const size = Number(url.searchParams.get("page_size"));
      const status = url.searchParams.get("status")!;
      if (current === 2 && fail)
        return route.fulfill({ status: 503, json: {} });
      const counts = {
        AVAILABLE: ended ? 20 : 21,
        HELD: 1,
        USED: 1,
        EXPIRED: ended ? 1 : 0,
      };
      const data =
        status === "AVAILABLE"
          ? wallet(counts.AVAILABLE, current, size)
          : {
              ...wallet(1),
              items: [
                voucher(
                  status === "HELD" ? 22 : status === "USED" ? 23 : 21,
                  status,
                ),
              ],
            };
      return route.fulfill({ json: { ...data, counts } });
    }
    if (url.pathname === "/api/v1/checkout/quote") {
      selected = route.request().postDataJSON().voucher_id;
      return route.fulfill({
        json: {
          lines: [],
          subtotal: 600000,
          shipping_fee: 0,
          total: selected ? 500000 : 600000,
          voucher_applied: !!selected,
          discount_amount: selected ? 100000 : 0,
        },
      });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto(shop + "/account/vouchers");
  await page.getByText("Trang sau").click();
  const last = page.getByRole("article", { name: "Voucher số 21" });
  await expect(last).toBeVisible();
  await expect(last.getByText("Dùng ngay")).toHaveAttribute(
    "href",
    "/products?release_id=release-21",
  );
  const checkoutList = (size: number) =>
    page.evaluate(async (size) => {
      const modulePath = "/src/features/vouchers/api.ts";
      const { fetchAvailableVouchers } = await import(modulePath);
      return (await fetchAvailableVouchers(undefined, size)).map(
        (item: { id: string }) => item.id,
      );
    }, size);
  fail = true;
  await expect(checkoutList(20)).rejects.toThrow();
  fail = false;
  const ids = await checkoutList(20);
  expect(ids).toHaveLength(21);
  expect(ids[20]).toBe("wallet-21");
  expect(await checkoutList(100)).toEqual(ids);
  ended = true;
  await page.clock.fastForward(61_000);
  await expect(page.locator(".voucher-card")).toHaveCount(20);
  await expect(page.getByText("Trang sau")).toHaveCount(0);
  for (const [tab, order] of [
    ["Đang giữ theo đơn", 22],
    ["Đã dùng", 23],
  ] as const) {
    await page.getByRole("button", { name: tab + " (1)" }).click();
    await expect(page.getByRole("link", { name: /Xem đơn/ })).toHaveAttribute(
      "href",
      "/account/orders/" + orderId(order),
    );
  }
  await page.getByRole("button", { name: "Hết hạn (1)" }).click();
  await expect(last.getByText("Đã hết hạn")).toBeVisible();
  ended = false;
  await page.goto(shop + "/checkout?variant_id=sku&quantity=1");
  await page.getByLabel("Chọn voucher trong ví").selectOption(ids[20]);
  await expect.poll(() => selected).toBe(ids[20]);
});

test("an offline wallet keeps the account and resumes on the chosen tab without reload", async ({
  page,
  context,
}) => {
  let walletRequests = 0;
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/me") return route.fulfill({ json: me });
    if (url.pathname === "/api/v1/me/vouchers") {
      walletRequests++;
      expect(url.searchParams.get("status")).toBe("HELD");
      return route.fulfill({
        json: {
          ...wallet(1),
          counts: { ...empty.counts, AVAILABLE: 2, HELD: 1 },
          items: [voucher(2, "HELD")],
        },
      });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto(shop + "/promotions");
  const open = page.getByRole("link", { name: "Ví voucher của tôi" });
  await expect(open).toBeVisible();
  await context.setOffline(true);
  await page.waitForFunction(() => !navigator.onLine);
  await open.click();
  await expect(
    page.getByRole("navigation", { name: "Menu tài khoản" }),
  ).toBeVisible();
  const warning = page.getByRole("alert");
  await expect(warning).toContainText(/kết nối/i);
  await expect(page.getByText("Chưa có voucher ở mục này")).toHaveCount(0);
  await page.getByRole("button", { name: /Đang giữ theo đơn/ }).click();
  await warning.getByRole("button", { name: "Thử lại" }).click();
  expect(walletRequests).toBe(0);
  await context.setOffline(false);
  await expect(
    page.getByRole("button", { name: "Đang giữ theo đơn (1)" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("button", { name: "Dùng được (2)" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Xem đơn đang giữ" }),
  ).toBeVisible();
  await expect(warning).toHaveCount(0);
  expect(walletRequests).toBe(1);
});

test("held and used vouchers retain the correct status without a valid order link", async ({
  page,
}) => {
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/me") return route.fulfill({ json: me });
    if (url.pathname !== "/api/v1/me/vouchers")
      return route.fulfill({ json: [] });
    const status = url.searchParams.get("status")!;
    const counts = { ...empty.counts, HELD: 3, USED: 3, EXPIRED: 1 };
    const items =
      status === "AVAILABLE"
        ? []
        : status === "EXPIRED"
          ? [{ ...voucher(4, status), order_id: orderId(4) }]
          : [
              voucher(1, status),
              { ...voucher(2, status), order_id: null },
              { ...voucher(3, status), order_id: "../other" },
            ];
    return route.fulfill({
      json: { ...empty, counts, items, total: items.length },
    });
  });
  await page.goto(shop + "/account/vouchers");
  for (const [label, link] of [
    ["Đang giữ theo đơn", "Xem đơn đang giữ"],
    ["Đã dùng", "Xem đơn đã dùng"],
  ]) {
    await page.getByRole("button", { name: label + " (3)" }).click();
    await expect(page.getByRole("link", { name: link })).toHaveAttribute(
      "href",
      "/account/orders/" + orderId(1),
    );
    for (const n of [2, 3]) {
      const card = page.getByRole("article", { name: "Voucher số " + n });
      await expect(card.getByText(label, { exact: true })).toBeVisible();
      await expect(card.getByRole("link", { name: /Xem đơn/ })).toHaveCount(0);
    }
    await expect(page.getByText("Đã hết hạn", { exact: true })).toHaveCount(0);
  }
  await page.getByRole("button", { name: "Hết hạn (1)" }).click();
  await expect(page.getByText("Đã hết hạn", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: /Xem đơn/ })).toHaveCount(0);
});

test("switch account with voucher conditions open and old wallet response in flight", async ({
  page,
}) => {
  await page.clock.install();
  let next = false;
  let hold = false;
  let release!: () => void;
  const pending = new Promise<void>((done) => {
    release = done;
  });
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/v1/me")
      return route.fulfill({
        json: next ? { ...me, id: "buyer-B", full_name: "Khách B" } : me,
      });
    if (path === "/api/v1/me/vouchers") {
      const json = next ? empty : wallet(1);
      if (hold && !next) await pending;
      return route.fulfill({ json });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto(shop + "/account/vouchers");
  await page.getByText("Chi tiết điều kiện →").click();
  await expect(page.getByRole("dialog")).toBeVisible();
  hold = true;
  const request = page.waitForRequest(/me\/vouchers/);
  await page.clock.fastForward(61_000);
  await request;
  next = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(page.getByRole("dialog")).toHaveCount(0);
  release();
  await expect(page.getByText("Chưa có voucher ở mục này")).toBeVisible();
  await expect(page.getByText(/VX-1/)).toHaveCount(0);
});

const now = Date.parse("2030-01-01T00:00:00Z");
const week = 7 * 86400000;
function promotion(n: number, remaining: number) {
  return {
    id: "release-" + n,
    title: "Ưu đãi " + n,
    starts_at,
    ends_at: new Date(now + remaining).toISOString(),
    description: "Kiểm thử",
    promo_code: null,
    rule,
    scope,
    quota: 10,
    remaining_quota: 1,
    claimed_by_me: false,
  };
}

test("promotions filter boundaries, tab resume, retry and responsive actions", async ({
  page,
}) => {
  await page.clock.setFixedTime(now);
  let promos: unknown = {};
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json:
        path === "/api/v1/me"
          ? me
          : path === "/api/v1/promotions"
            ? promos
            : [],
    });
  });
  await page.goto(shop + "/promotions");
  await expect(page.getByRole("alert")).toContainText("Chưa tải");
  await expect(page).toHaveTitle("Khuyến mãi | VeloAxis");
  promos = [
    promotion(1, 0),
    promotion(2, week),
    promotion(3, week + 1),
    {
      ...promotion(4, week * 2),
      starts_at: new Date(now + 1000).toISOString(),
    },
  ];
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByText("Chưa mở nhận")).toBeDisabled();
  await expect(page.getByRole("button", { name: "Đã hết hạn" })).toBeDisabled();
  await page.getByRole("button", { name: "Sắp hết hạn" }).click();
  await expect(page.locator(".voucher-card")).toHaveCount(1);
  await expect(page.getByRole("article", { name: "Ưu đãi 2" })).toBeVisible();
  await page.clock.setFixedTime(now + week + 2);
  await page.evaluate(() =>
    document.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(page.getByRole("article", { name: "Ưu đãi 2" })).toHaveCount(0);
  await page.getByText("Giảm theo %").click();
  await page.getByText("Xóa bộ lọc").click();
  await expect(page.locator(".voucher-card")).toHaveCount(4);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.getByText("Chi tiết điều kiện →").first().click();
    await expect(page.getByRole("dialog")).toContainText("giờ Việt Nam");
    await page.keyboard.press("Escape");
  }
});

for (const result of [200, 201, "lost", 409]) {
  test(
    "claim response " + result + " refreshes without a second POST",
    async ({ page }) => {
      await page.clock.setFixedTime(now);
      let posted = 0;
      let rechecked = false;
      let release!: () => void;
      const pending = new Promise<void>((done) => {
        release = done;
      });
      await page.route("**/api/v1/**", async (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path === "/api/v1/me") return route.fulfill({ json: me });
        if (path === "/api/v1/promotions") {
          if (posted) rechecked = true;
          return route.fulfill({
            json: [
              {
                ...promotion(1, week),
                claimed_by_me: !!posted && result !== 409,
                remaining_quota: posted ? 0 : 1,
              },
            ],
          });
        }
        if (path === "/api/v1/promotions/release-1/claim") {
          expect(route.request().headers()["x-requested-with"]).toBe(
            "VeloAxis",
          );
          posted++;
          await pending;
          if (result === "lost") return route.abort();
          if (result === 409)
            return route.fulfill({
              status: 409,
              json: { code: "VOUCHER_EXPIRED", message: "Đã hết hạn" },
            });
          return route.fulfill({
            status: Number(result),
            json: { ...voucher(1), channel: "PUBLIC" },
          });
        }
        return route.fulfill({ json: [] });
      });
      await page.goto(shop + "/promotions");
      const card = page.getByRole("article");
      await card.getByText("Thu thập").click();
      await expect(card.getByText("Đang thu thập…")).toBeDisabled();
      release();
      await expect.poll(() => rechecked).toBe(true);
      await expect(page.getByRole("status")).toContainText(
        result === 409 ? "hết hạn" : "Đã lưu",
      );
      if (result !== 409)
        await expect(card.getByRole("link", { name: /Đã lưu/ })).toBeVisible();
      expect(posted).toBe(1);
    },
  );
}
