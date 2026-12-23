import { expect, test, type Page } from "@playwright/test";

const list = "/account/orders";

async function login(page: Page, path = list) {
  await page.goto(path);
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel("Tên đăng nhập").fill("demo");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("VeloAxis123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const pay = (page: Page) => button(page, "Tiếp tục thanh toán");
const cancel = (page: Page) => button(page, "Hủy đơn");
const back = (page: Page) => page.getByRole("link", { name: "Danh sách đơn hàng" });
const timeline = (page: Page) => page.getByRole("region", { name: "Tiến trình đơn hàng" });
const card = (page: Page, code: string) => page.getByRole("article", { name: code });
const menu = (page: Page) => page.getByRole("navigation", { name: "Menu tài khoản" });

test("account menu, pagination, stored totals and every order history", async ({ page }) => {
  await login(page, "/account");
  await menu(page).getByText("Đơn hàng của tôi").click();
  await expect(page.getByRole("article")).toHaveCount(5);
  const first = card(page, "VA-SAMPLE01");
  for (const text of ["VeloAxis R1", "20.900.000", "Chờ thanh toán", "Chưa thanh toán"])
    await expect(first).toContainText(text);
  await expect(first.locator("time")).toHaveAttribute("datetime", /Z$/);
  await expect(card(page, "VA-SAMPLE02")).toContainText("Thất bại");
  await card(page, "VA-SAMPLE05").getByRole("link").click();
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("r1-green-m");
  await expect(summary).toContainText("bottle-default");
  await expect(summary).toContainText("21.080.000");
  await expect(timeline(page).locator("strong")).toHaveText(["Chờ thanh toán", "Đã xác nhận"]);
  await back(page).click();
  await button(page, "Sau").click();
  await expect(page).toHaveURL(/orders\?page=2$/);
  const steps = ["Chờ thanh toán", "Đã xác nhận", "Đang chuẩn bị", "Đang giao", "Hoàn thành"];
  for (const [number, history] of [
    ["06", steps.slice(0, 3)],
    ["07", steps.slice(0, 4)],
    ["08", steps],
    ["09", ["Chờ thanh toán", "Đã hủy"]],
    ["10", ["Chờ thanh toán", "Hết hạn"]],
  ] as const) {
    const row = card(page, "VA-SAMPLE" + number);
    await expect(row).toContainText(history.at(-1)!);
    await row.getByRole("link").click();
    await expect(timeline(page).locator("strong")).toHaveText([...history]);
    await expect(timeline(page).locator("time")).toHaveCount(history.length);
    await expect(pay(page)).toHaveCount(0);
    await expect(cancel(page)).toHaveCount(0);
    await back(page).click();
    await expect(page).toHaveURL(/orders\?page=2$/);
  }
  await button(page, "Trước").click();
  await expect(first).toBeVisible();
  await page.goBack();
  await expect(card(page, "VA-SAMPLE10")).toBeVisible();
});

test("loading and recoverable list error, out-of-range page after login", async ({ page }) => {
  await page.addInitScript(() => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "veloaxis.orders") {
        Storage.prototype.setItem = write;
        throw new Error("Temporary storage error");
      }
      write.call(this, key, value);
    };
  });
  let resume!: () => void;
  const paused = new Promise<void>((resolve) => { resume = resolve; });
  await page.route("**/features/orders/fixtures/orders.ts*", async (route) => {
    await paused;
    await route.continue();
  });
  await login(page, list + "?page=999");
  await expect(page.getByRole("status", { name: "Đang tải đơn hàng" })).toBeVisible();
  resume();
  await expect(page.getByRole("alert")).toContainText("Chưa tải được đơn hàng");
  await button(page, "Thử lại").click();
  await expect(page).toHaveURL(/orders\?page=2$/);
  await expect(card(page, "VA-SAMPLE10")).toBeVisible();
});

test("resume a failed payment on the same order and return to updated details", async ({ page }) => {
  await login(page, list + "/sample-2");
  await expect(page.getByText(/Hạn thanh toán/)).toBeVisible();
  await pay(page).dblclick();
  await expect(page).toHaveURL(/checkout\/mock-payment\/sample-2$/);
  await button(page, "Thành công").click();
  await expect(page).toHaveURL(/checkout\/result\/sample-2$/);
  await expect(page.getByRole("heading", { name: "Thanh toán thành công" })).toBeVisible();
  await page.getByRole("link", { name: "Chi tiết đơn" }).click();
  await expect(page).toHaveURL(/orders\/sample-2$/);
  await expect(timeline(page)).toContainText("Đã xác nhận");
  await expect(pay(page)).toHaveCount(0);
  await back(page).click();
  await expect(card(page, "VA-SAMPLE02")).toContainText("Đã thanh toán");
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem("veloaxis.orders")!).orders.length)).toBe(10);
});

test("cancel dialog supports escape, keeping the order and duplicate confirmation", async ({ page }) => {
  await login(page, list + "/sample-1");
  await cancel(page).click();
  await expect(page.getByRole("dialog")).toContainText("VA-SAMPLE01");
  await expect(button(page, "Giữ đơn")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(cancel(page)).toBeFocused();
  await cancel(page).click();
  await button(page, "Giữ đơn").click();
  await expect(pay(page)).toBeEnabled();
  await cancel(page).click();
  await button(page, "Xác nhận hủy").evaluate((element) => {
    (element as HTMLButtonElement).click();
    (element as HTMLButtonElement).click();
  });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(timeline(page).locator("strong")).toHaveText(["Chờ thanh toán", "Đã hủy"]);
  await expect(pay(page)).toHaveCount(0);
  await expect(cancel(page)).toHaveCount(0);
  await back(page).click();
  await expect(card(page, "VA-SAMPLE01")).toContainText("Đã hủy");
  await expect(card(page, "VA-SAMPLE01")).toContainText("Đã đóng phiên");
});

test("a stale confirmation refreshes the order when payment wins the race", async ({ page }) => {
  await login(page, list + "/sample-1");
  await cancel(page).click();
  await page.evaluate(async () => {
    const path = "/src/features/orders/api/localRepository.ts";
    const { simulatePayment } = await import(path);
    simulatePayment("local-password", "sample-1", "success");
  });
  await button(page, "Xác nhận hủy").click();
  await expect(page.getByRole("alert")).toContainText("Chưa xác nhận được yêu cầu hủy");
  await expect(timeline(page).locator("strong")).toHaveText(["Chờ thanh toán", "Đã xác nhận"]);
  await expect(cancel(page)).toHaveCount(0);
  await expect(pay(page)).toHaveCount(0);
  await back(page).click();
  await expect(card(page, "VA-SAMPLE01")).toContainText("Đã thanh toán");
});

test("processing cancellation waits for reconciliation on details, result and list", async ({ page }) => {
  await login(page, list + "/sample-3");
  await expect(page.getByText("Đang xử lý")).toBeVisible();
  await expect(pay(page)).toHaveCount(0);
  await cancel(page).click();
  await button(page, "Xác nhận hủy").click();
  await expect(page.getByRole("status")).toContainText("Yêu cầu hủy đang chờ đối soát");
  await expect(timeline(page).locator("strong")).toHaveText(["Chờ thanh toán"]);
  await expect(cancel(page)).toHaveCount(0);
  await expect(pay(page)).toHaveCount(0);
  await page.getByRole("link", { name: "Kiểm tra thanh toán" }).click();
  await expect(page.getByRole("heading", { name: "Cần đối soát" })).toBeVisible();
  await expect(button(page, "Thanh toán lại")).toHaveCount(0);
  await page.getByRole("link", { name: "Chi tiết đơn" }).click();
  await back(page).click();
  await expect(card(page, "VA-SAMPLE03")).toContainText("Yêu cầu hủy đang chờ đối soát");
  await card(page, "VA-SAMPLE04").getByRole("link").click();
  await expect(page.getByRole("status")).toContainText("đang được đối soát");
  await expect(cancel(page)).toHaveCount(0);
  await expect(pay(page)).toHaveCount(0);
});

test("the stored deadline expires while details are open", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-05-10T17:00:00Z") });
  await login(page);
  await expect(card(page, "VA-SAMPLE01")).toBeVisible();
  await page.evaluate(() => {
    const db = JSON.parse(sessionStorage.getItem("veloaxis.orders")!);
    db.orders[0].payment_deadline = "2026-05-10T17:01:00Z";
    sessionStorage.setItem("veloaxis.orders", JSON.stringify(db));
  });
  await card(page, "VA-SAMPLE01").getByRole("link").click();
  await expect(page.getByText(/Hạn thanh toán/)).toContainText("00:01 11/05/2026");
  await expect(pay(page)).toBeVisible();
  await page.clock.fastForward(61_000);
  await expect(timeline(page)).toContainText("Hết hạn");
  await expect(pay(page)).toHaveCount(0);
  await expect(cancel(page)).toHaveCount(0);
  await back(page).click();
  await expect(card(page, "VA-SAMPLE01")).toContainText("Hết hạn");
});

test("checkout snapshot survives profile and catalog changes and account switching", async ({ page }) => {
  await login(page, "/checkout?variant_id=r1-green-m&quantity=2");
  await page.getByLabel("Họ và tên").fill("Người nhận mẫu");
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByLabel("Tỉnh/Thành phố").fill("Đà Nẵng");
  await page.getByLabel("Phường/Xã").fill("Hải Châu");
  await page.getByLabel("Số nhà, đường").fill("2 Bạch Đằng");
  await page.getByLabel("Ghi chú").fill("Giao buổi sáng");
  await button(page, "Đặt hàng và thanh toán").click();
  await button(page, "Rời trang").click();
  await page.getByRole("link", { name: "Chi tiết đơn" }).click();
  await expect(timeline(page)).toBeVisible();
  const url = page.url();
  await menu(page).getByText("Thông tin cá nhân").click();
  await page.getByLabel("Họ và tên").fill("Tên mới");
  await page.getByLabel("Email", { exact: true }).fill("changed@example.com");
  await button(page, "Lưu thay đổi").click();
  await page.evaluate(() => sessionStorage.setItem("veloaxis.mock.price", "500000"));
  await menu(page).getByText("Đơn hàng của tôi").click();
  await page.getByRole("article").first().getByRole("link").click();
  await expect(page).toHaveURL(url);
  const delivery = page.getByRole("region", { name: "Thông tin nhận hàng" });
  for (const text of ["Người nhận mẫu", "0901234567", "an@example.com", "2 Bạch Đằng", "Giao buổi sáng"])
    await expect(delivery).toContainText(text);
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  for (const text of ["r1-green-m", "Số lượng: 2", "20.900.000", "41.800.000", "Phí giao hàng"])
    await expect(summary).toContainText(text);
  await button(page, "Đăng xuất").click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("Người nhận mẫu")).toHaveCount(0);
  await button(page, "Tiếp tục với Google").click();
  await menu(page).getByText("Đơn hàng của tôi").click();
  await expect(page.getByText("Bạn chưa có đơn hàng")).toBeVisible();
  await page.evaluate((path) => {
    history.pushState({}, "", path);
    dispatchEvent(new PopStateEvent("popstate"));
  }, url);
  await expect(page.getByRole("alert")).toContainText("Không tìm thấy đơn hàng");
  await expect(page.getByText("Người nhận mẫu")).toHaveCount(0);
  await expect(page.getByText("41.800.000", { exact: false })).toHaveCount(0);
  await expect(pay(page)).toHaveCount(0);
});

for (const width of [320, 390, 768, 1440]) {
  test(`account layout at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 860 });
    await login(page);
    await expect(card(page, "VA-SAMPLE01")).toBeVisible();
    const fits = async () => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    };
    await fits();
    await card(page, "VA-SAMPLE01").getByRole("link").click();
    await cancel(page).click();
    await fits();
    await button(page, "Giữ đơn").click();
    await menu(page).getByText("Thông tin cá nhân").click();
    await expect(page.getByLabel("Họ và tên")).toBeVisible();
    await fits();
  });
}
