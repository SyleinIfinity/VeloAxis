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
    failWrite: false,
    waitList: Promise.resolve(),
    waitPatch: Promise.resolve(),
    listRequests: 0,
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
      }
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

for (const pending of ["GET", "PATCH"]) {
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
      if (pending === "PATCH") {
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
      resolve();
      await expect(page.getByText("Bạn chưa có thông báo nào.")).toBeVisible();
      await expect(page.getByText("Ưu đãi số 1")).toHaveCount(0);
      await page.keyboard.press("Escape");
      await expect(unreadButton(page, 0)).toBeVisible();
      await expect(page).toHaveURL(/\/promotions$/);
    },
  );
}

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
