import { expect, test, type Page } from "@playwright/test";

const orderId = "32bb5311-2f1f-41e2-9689-d0b549e8f110";
const orderPath = "/account/orders/" + orderId;
const walletPath = "/account/vouchers";
const unreadButton = (page: Page, count: number) =>
  page.getByRole("button", {
    name: `Thông báo, ${count} chưa đọc`,
    exact: true,
  });

function message(index: number, path = walletPath) {
  return {
    id: "message-" + index,
    event_type: "VOUCHER_GRANTED",
    title: "Ưu đãi số " + index,
    body: "Kiểm tra ví của bạn",
    target_path: path,
    created_at: "2026-12-24T12:00:00Z",
    read_at: null as string | null,
  };
}

async function inbox(page: Page, size = 21) {
  const state = {
    user: "A",
    items: Array.from({ length: size }, (_, i) => message(i + 1)),
    patches: 0,
    failRead: false,
    failBadge: false,
    failWrite: false,
    waitList: Promise.resolve(),
    waitPatch: Promise.resolve(),
    listRequests: 0,
    unreadRequests: 0,
    expired: "" as "" | "badge" | "list" | "patch",
  };
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.pathname === "/api/v1/me")
      return route.fulfill({
        json: {
          id: state.user,
          role: "CUSTOMER",
          username: "Khách " + state.user,
        },
      });
    if (url.pathname === "/api/v1/me/vouchers")
      return route.fulfill({
        json: {
          page: 1,
          page_size: 20,
          total: 0,
          items: [],
          counts: { AVAILABLE: 0, HELD: 0, EXPIRED: 0, USED: 0 },
        },
      });
    if (url.pathname === "/api/v1/orders/" + orderId)
      return route.fulfill({
        status: 404,
        json: { message: "Không tìm thấy đơn hàng" },
      });
    if (url.pathname === "/api/v1/me/notifications") {
      const unread = url.searchParams.get("unread");
      expect([null, "true"]).toContain(unread);
      expect(url.searchParams.get("page_size")).toBe("20");
      const current = Number(url.searchParams.get("page"));
      const items =
        state.user === "A"
          ? state.items.filter((item) => !unread || !item.read_at)
          : [];
      if (!unread) {
        state.listRequests++;
        await state.waitList;
        if (state.failRead) return route.fulfill({ status: 503, json: {} });
      } else if (current === 1) {
        state.unreadRequests++;
        if (state.failBadge) return route.fulfill({ status: 503, json: {} });
      }
      if (state.expired === (unread ? "badge" : "list"))
        return route.fulfill({ status: 401, json: {} });
      return route.fulfill({
        json: {
          items: items.slice((current - 1) * 20, current * 20),
          total: items.length,
          page: current,
          page_size: 20,
        },
      });
    }
    if (url.pathname.startsWith("/api/v1/me/notifications/")) {
      expect(request.method()).toBe("PATCH");
      expect(request.headers()["x-requested-with"]).toBe("VeloAxis");
      expect(request.postDataJSON()).toEqual({ read: true });
      state.patches++;
      const item = state.items.find((item) =>
        url.pathname.endsWith("/" + item.id),
      )!;
      await state.waitPatch;
      if (state.expired === "patch")
        return route.fulfill({ status: 401, json: {} });
      if (state.failWrite) return route.fulfill({ status: 503, json: {} });
      item.read_at ??= "2026-12-24T14:00:00Z";
      return route.fulfill({ json: item });
    }
    return route.fulfill({ json: [] });
  });
  return state;
}

test("21 unread, keyboard, failed save and double click on the last page", async ({
  page,
}) => {
  const state = await inbox(page);
  await page.goto("/promotions");
  await unreadButton(page, 21).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Thông báo" });
  await expect(dialog.getByRole("listitem")).toHaveCount(20);
  await page.keyboard.press("Escape");
  await expect(unreadButton(page, 21)).toBeFocused();
  await unreadButton(page, 21).click();
  await dialog.getByRole("button", { name: "Chưa đọc", exact: true }).click();
  await dialog.getByRole("button", { name: "Trang sau" }).click();
  const last = dialog.getByRole("button", { name: /Ưu đãi số 21/ });
  state.failWrite = true;
  await last.click();
  await expect(dialog.getByRole("alert")).toContainText("Chưa đánh dấu");
  await expect(last).toContainText("Chưa đọc");
  await expect(unreadButton(page, 21)).toHaveCount(1);
  state.failWrite = false;
  let release!: () => void;
  state.waitPatch = new Promise((resolve) => {
    release = resolve;
  });
  await dialog.getByRole("button", { name: "Thử lại" }).click();
  await expect(last).toBeDisabled();
  await last.evaluate((el: HTMLButtonElement) => el.click());
  release();
  await expect(page).toHaveURL(/\/account\/vouchers$/);
  await unreadButton(page, 20).click();
  await dialog.getByRole("button", { name: "Trang sau" }).click();
  await expect(last).not.toContainText("Chưa đọc");
  const firstRead = state.items[20].read_at;
  await last.click();
  await expect(dialog).toHaveCount(0);
  await expect(unreadButton(page, 20)).toBeVisible();
  expect(state.patches).toBe(2);
  expect(state.items[20].read_at).toBe(firstRead);
});

test("retry GET, mark in place, recover page and reject unsafe paths", async ({
  page,
}) => {
  const state = await inbox(page);
  state.failRead = true;
  state.items[0].target_path = "//outside.test/account/vouchers";
  state.items[1].target_path = orderPath;
  await page.goto("/promotions");
  await unreadButton(page, 21).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("alert")).toContainText("Chưa tải");
  state.failRead = false;
  await dialog.getByText("Thử lại").click();
  await dialog.getByRole("button", { name: "Chưa đọc", exact: true }).click();
  await dialog.getByText("Trang sau").click();
  await dialog.getByText("Đánh dấu đã đọc").click();
  await expect(dialog.getByRole("listitem")).toHaveCount(20);
  await expect(dialog.getByText("Trang sau")).toHaveCount(0);
  await dialog.getByText("Ưu đãi số 1", { exact: true }).click();
  await expect(page).toHaveURL(/\/promotions$/);
  await dialog.getByText("Quay lại hộp thư").click();
  await dialog.getByText("Ưu đãi số 2", { exact: true }).click();
  await expect(page).toHaveURL(new RegExp(orderPath + "$"));
  await expect(
    page.getByRole("link", { name: "Về danh sách đơn" }),
  ).toHaveAttribute("href", "/account/orders");
});

for (const pending of ["GET", "PATCH", "late 401"]) {
  test(
    "customer switch during " + pending + " discards late data and navigation",
    async ({ page }) => {
      await page.clock.install();
      const state = await inbox(page, 1);
      let resolve!: () => void;
      const pendingRequest = new Promise<void>((done) => {
        resolve = done;
      });
      if (pending === "GET") state.waitList = pendingRequest;
      else state.waitPatch = pendingRequest;
      await page.goto("/promotions");
      await unreadButton(page, 1).click();
      if (pending !== "GET") {
        await page.getByText("Ưu đãi số 1").click();
        await expect.poll(() => state.patches).toBe(1);
      } else {
        await expect.poll(() => state.listRequests).toBeGreaterThan(0);
        await expect(page.getByText("Đang tải thông báo…")).toBeVisible();
      }
      state.user = "B";
      await page.clock.fastForward(31_000);
      await page.evaluate(() =>
        window.dispatchEvent(new Event("visibilitychange")),
      );
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await unreadButton(page, 0).click();
      if (pending === "late 401") state.expired = "patch";
      const late =
        pending === "late 401"
          ? page.waitForResponse(
              (response) =>
                response.request().method() === "PATCH" &&
                response.status() === 401,
            )
          : undefined;
      resolve();
      await late;
      await expect(page.getByText("Bạn chưa có thông báo nào.")).toBeVisible();
      await expect(page.getByText("Ưu đãi số 1")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(unreadButton(page, 0)).toBeVisible();
      await expect(page).toHaveURL(/\/promotions$/);
    },
  );
}

for (const source of ["badge", "list", "patch"] as const) {
  test(
    "401 from " +
      source +
      " clears the inbox and preserves the account return path",
    async ({ page }) => {
      await page.clock.install();
      const state = await inbox(page, 2);
      await page.goto(walletPath + "?from=bell");
      await unreadButton(page, 2).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("listitem")).toHaveCount(2);
      state.expired = source;
      if (source === "patch")
        await dialog.getByText("Đánh dấu đã đọc").first().click();
      else if (source === "list") {
        await dialog
          .getByRole("button", { name: "Chưa đọc", exact: true })
          .click();
        await dialog.getByRole("button", { name: "Tất cả" }).click();
      } else await page.clock.fastForward(61_000);
      await expect(page).toHaveURL(/\/login$/);
      await expect(dialog).toHaveCount(0);
      await expect(page.getByText("Kiểm tra ví của bạn")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: /^Thông báo/ }),
      ).toHaveCount(0);
      expect(await page.evaluate(() => history.state.usr.from)).toBe(
        walletPath + "?from=bell",
      );
    },
  );
}

test("503 during refresh retains the unread badge and messages until retry", async ({
  page,
}) => {
  await page.clock.install();
  const state = await inbox(page, 1);
  await page.goto("/promotions");
  await unreadButton(page, 1).click();
  const dialog = page.getByRole("dialog");
  const row = dialog.getByRole("listitem");
  await expect(row).toContainText("Chưa đọc");
  for (const failure of ["failBadge", "failRead"] as const) {
    state[failure] = true;
    await page.clock.fastForward(61_000);
    await expect(dialog.getByRole("alert")).toBeVisible();
    await expect(unreadButton(page, 1)).toHaveCount(1);
    await expect(row).toContainText("Chưa đọc");
    state[failure] = false;
    await dialog.getByRole("button", { name: "Thử lại" }).click();
    await expect(dialog.getByRole("alert")).toHaveCount(0);
  }
  await page.keyboard.press("Escape");
  await expect(unreadButton(page, 1)).toBeFocused();
});

test("open inbox polls new and externally read items with one unread request per tick", async ({
  page,
}) => {
  await page.clock.install();
  const state = await inbox(page, 0);
  await page.goto("/promotions");
  await unreadButton(page, 0).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("Bạn chưa có thông báo nào.")).toBeVisible();
  state.items.push(message(1));
  await page.clock.fastForward(61_000);
  await expect(unreadButton(page, 1)).toHaveCount(1);
  await expect(dialog.getByRole("listitem")).toContainText("Chưa đọc");
  state.items[0].read_at = "2026-12-25T10:00:00Z";
  await page.clock.fastForward(61_000);
  await expect(unreadButton(page, 0)).toHaveCount(1);
  await expect(dialog.getByRole("listitem")).not.toContainText("Chưa đọc");
  await dialog.getByRole("button", { name: "Chưa đọc", exact: true }).click();
  await expect(dialog.getByText("Bạn đã đọc hết thông báo.")).toBeVisible();
  const before = state.unreadRequests;
  state.items.unshift(message(2));
  await page.clock.fastForward(61_000);
  await expect(dialog.getByText("Ưu đãi số 2")).toBeVisible();
  await expect(unreadButton(page, 1)).toHaveCount(1);
  expect(state.unreadRequests - before).toBe(1);
});

test("periodic updates preserve the unread page and recover when it disappears", async ({
  page,
}) => {
  await page.clock.install();
  const state = await inbox(page);
  await page.goto("/promotions");
  await unreadButton(page, 21).click();
  const dialog = page.getByRole("dialog");
  const unread = dialog.getByRole("button", { name: "Chưa đọc", exact: true });
  await unread.click();
  await dialog.getByText("Trang sau").click();
  await expect(dialog.getByText("Ưu đãi số 21")).toBeVisible();
  state.items.push(message(22));
  await page.clock.fastForward(61_000);
  await expect(dialog.getByText("Ưu đãi số 22")).toBeVisible();
  await expect(unreadButton(page, 22)).toHaveCount(1);
  for (const item of state.items.slice(20))
    item.read_at = "2026-12-25T10:00:00Z";
  await page.clock.fastForward(61_000);
  await expect(dialog.getByRole("listitem")).toHaveCount(20);
  await expect(unread).toHaveAttribute("aria-pressed", "true");
  await expect(unreadButton(page, 20)).toHaveCount(1);
});

test("keyboard focus follows retry, the read item, its successor and the empty filter", async ({
  page,
}) => {
  const state = await inbox(page, 3);
  await page.goto("/promotions");
  await unreadButton(page, 3).press("Enter");
  const dialog = page.getByRole("dialog");
  const mark = dialog.getByRole("button", { name: "Đánh dấu đã đọc" }).first();
  const retry = dialog.getByRole("button", { name: "Thử lại" });
  const unread = dialog.getByRole("button", { name: "Chưa đọc", exact: true });
  await expect(mark).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: "Đóng thông báo" }),
  ).toBeFocused();
  for (let i = 0; i < 4; i++) await page.keyboard.press("Tab");
  await expect(mark).toBeFocused();
  state.failWrite = true;
  await page.keyboard.press("Enter");
  await expect(retry).toBeFocused();
  await expect(unreadButton(page, 3)).toHaveCount(1);
  state.failWrite = false;
  await page.keyboard.press("Enter");
  await expect(
    dialog.getByRole("button", { name: /Ưu đãi số 1/ }),
  ).toBeFocused();
  await unread.press("Enter");
  await expect(dialog.getByRole("listitem")).toHaveCount(2);
  await mark.press("Enter");
  await expect(
    dialog.getByRole("button", { name: /Ưu đãi số 3/ }),
  ).toBeFocused();
  await mark.press("Enter");
  await expect(unread).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(unreadButton(page, 0)).toBeFocused();
});

test.describe("touch and small screens", () => {
  test.use({ hasTouch: true });
  test("the list scrolls independently while the close action remains visible", async ({
    page,
  }) => {
    await inbox(page);
    await page.goto("/promotions");
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: width < 390 ? 640 : 844 });
      await unreadButton(page, 21).tap();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("listitem").last().scrollIntoViewIfNeeded();
      const close = dialog.getByRole("button", { name: "Đóng thông báo" });
      await expect(close).toBeInViewport();
      expect(
        await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
      ).toBeTruthy();
      await close.tap();
      await expect(unreadButton(page, 21)).toBeFocused();
    }
  });
});
