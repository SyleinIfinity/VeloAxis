import { expect, test, type Page } from "@playwright/test";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";

import { mockAccount, makeOrder } from "../fixtures/accountApi";

async function fits(page: Page, width: number) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(width);
}

test("new accounts show real empty states without seeding browser storage", async ({
  page,
}) => {
  await mockAccount(page, { empty: true });
  for (const [path, text] of [
    ["address", "Chưa có địa chỉ nào."],
    ["orders", "Bạn chưa có đơn hàng"],
    ["favorites", "Bạn chưa lưu sản phẩm nào"],
  ]) {
    await page.goto(`/account/${path}`);
    await expect(page.getByText(text)).toBeVisible();
  }
  expect(
    await page.evaluate(() => sessionStorage.getItem("veloaxis.orders")),
  ).toBeNull();
});
test("address CRUD, accent-free selector and changing province resets ward", async ({
  page,
}) => {
  await mockAccount(page, { empty: true });
  await page.goto("/account/address");
  await page
    .getByRole("button", { name: "+ Thêm địa chỉ", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Số nhà, đường").fill("12 Lê Lợi");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).fill("ha noi");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).press("ArrowDown");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).press("Enter");
  await dialog.getByLabel("Phường/Xã", {exact:true}).fill("ba dinh");
  await dialog.getByLabel("Phường/Xã", {exact:true}).press("ArrowDown");
  await dialog.getByLabel("Phường/Xã", {exact:true}).press("Enter");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).fill("da nang");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).press("ArrowDown");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).press("Enter");
  await expect(dialog.getByLabel("Phường/Xã", { exact: true })).toHaveValue("");
  await dialog.getByLabel("Phường/Xã", {exact:true}).fill("hai chau");
  await dialog.getByLabel("Phường/Xã", {exact:true}).press("ArrowDown");
  await dialog.getByLabel("Phường/Xã", {exact:true}).press("Enter");
  await dialog.getByRole("button", { name: "Lưu địa chỉ" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("12 Lê Lợi", { exact: true })).toBeVisible();
  await page.goto("/account");
  await expect(page.locator(".profile-default-address-value")).toContainText(
    "12 Lê Lợi",
  );
  await page.goto("/account/address");
  await page.getByRole("button", { name: "Sửa", exact: true }).click();
  await dialog.getByLabel("Số nhà, đường").fill("99 Lê Lợi");
  await dialog.getByRole("button", { name: "Lưu địa chỉ" }).click();
  await expect(page.getByText("99 Lê Lợi", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Xóa", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận xóa" }).click();
  await expect(page.getByText("Chưa có địa chỉ nào.")).toBeVisible();
});
test("orders use URL filters, paging, details and newest-first tracking", async ({
  page,
}) => {
  await mockAccount(page);
  await page.goto("/account/orders");
  await expect(page.getByRole("article")).toHaveCount(5);
  await page.getByRole("button", { name: "Sau", exact: true }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("link", { name: "Xem chi tiết", exact: true }).click();
  await expect(
    page.getByRole("region", { name: "Thông tin nhận hàng" }),
  ).toContainText("54 Nguyễn Chí Thanh");
  await page.getByRole("link", { name: "Danh sách đơn hàng" }).click();
  await expect(page).toHaveURL(/page=2/);
  await page.getByRole("link", { name: "Theo dõi đơn", exact: true }).click();
  await expect(page.locator(".order-timeline strong")).toHaveText([
    "Đã xác nhận",
    "Chờ thanh toán",
  ]);
  await page.goto("/account/orders");
  await page
    .getByRole("button", { name: "Chờ thanh toán", exact: true })
    .click();
  await expect(page).toHaveURL(/status=PENDING_PAYMENT/);
  await expect(page.getByText("Không có đơn hàng phù hợp")).toBeVisible();
  await page.getByRole("button", { name: "Xem tất cả đơn" }).click();
  await page.getByLabel("Mã đơn hoặc tên sản phẩm").fill("xe dap");
  await page.getByRole("button", { name: "Tìm đơn hàng" }).click();
  await expect(page).toHaveURL(/q=xe\+dap/);
  await page.reload();
  await expect(page.getByLabel("Mã đơn hoặc tên sản phẩm")).toHaveValue(
    "xe dap",
  );
});
test("cancel guards duplicate submissions and shows authoritative state", async ({
  page,
}) => {
  const calls = await mockAccount(page, { pending: true });
  await page.goto(`/account/orders/${makeOrder(1).id}`);
  await page.getByRole("button", { name: "Hủy đơn", exact: true }).click();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Hủy đơn", exact: true }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Hủy đơn", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).evaluate((el) => {
    (el as HTMLButtonElement).click();
    (el as HTMLButtonElement).click();
  });
  await expect(page.locator(".order-timeline strong").first()).toHaveText(
    "Đã hủy",
  );
  expect(calls.cancel).toBe(1);
  await expect(
    page.getByRole("button", { name: "Hủy đơn", exact: true }),
  ).toHaveCount(0);
});
test("payment conflict refreshes state and checkout handoff stays explicit", async ({
  page,
}) => {
  await mockAccount(page, { pending: true, conflictCancel: true });
  await page.goto(`/account/orders/${makeOrder(1).id}`);
  await page.getByRole("button", { name: "Tiếp tục thanh toán" }).click();
  await expect(page.getByRole("alert")).toContainText("đang chờ kết nối");
  await page.getByRole("button", { name: "Hủy đơn", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByRole("alert")).toContainText("không còn đủ điều kiện");
  await expect(
    page.getByRole("button", { name: "Hủy đơn", exact: true }),
  ).toHaveCount(0);
});
test("favorites wait for the current customer when the product page opens", async ({
  page,
}) => {
  await mockAccount(page, { empty: true });
  let release!: () => void;
  const session = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/api/v1/me", async (route) => {
    await session;
    await route.fallback();
  });
  const save = page.getByRole("button", { name: "Lưu yêu thích" });
  try {
    await page.goto("/products/veloaxis-r1?variant_id=r1-green-m");
    await expect(save).toBeVisible();
    await expect(save).toBeDisabled();
  } finally {
    release();
  }
  await save.click();
  await expect(
    page.getByRole("button", { name: "Đã yêu thích" }),
  ).toHaveAttribute("aria-pressed", "true");
});
test("favorites link to selected SKU, remove and save from detail", async ({
  page,
}) => {
  await mockAccount(page);
  await page.goto("/account/favorites");
  await page.getByRole("link", { name: "VeloAxis R1" }).click();
  await expect(page).toHaveURL(/variant_id=r1-green-m/);
  await expect(
    page.getByRole("button", { name: "Đã yêu thích" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Đã yêu thích" }).click();
  await expect(
    page.getByRole("button", { name: "Lưu yêu thích" }),
  ).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Lưu yêu thích" }).click();
  await expect(
    page.getByRole("button", { name: "Đã yêu thích" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("/account/favorites");
  await page.getByRole("button", { name: /Bỏ yêu thích/ }).click();
  await expect(page.getByText("Bạn chưa lưu sản phẩm nào")).toBeVisible();
});
test("list failure retries; missing order is private; logout clears account screen", async ({
  page,
}) => {
  const calls = await mockAccount(page, { failList: true });
  await page.goto("/account/orders");
  await expect(page.getByRole("alert")).toContainText("Chưa tải được đơn hàng");
  calls.failList = false;
  await page.getByRole("button", { name: "Thử lại" }).click();
  await expect(page.getByRole("article")).toHaveCount(5);
  await page.goto("/account/orders/99999999-9999-9999-9999-999999999999");
  await expect(page.getByRole("alert")).toContainText(
    "Không tìm thấy đơn hàng",
  );
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto("/account/favorites");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText("VeloAxis R1", { exact: true })).toHaveCount(0);
});
for (const width of [390, 1440])
  test(`account pages and address dialog fit ${width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.setViewportSize({ width, height: 1000 });
    await mockAccount(page);
    for (const path of [
      "address",
      "favorites",
      "orders",
      `orders/${makeOrder(1).id}`,
      `orders/${makeOrder(1).id}/tracking`,
    ]) {
      await page.goto(`/account/${path}`);
      await expect(page.locator(".account-content h1")).toBeVisible();
      await expect(
        page.locator(
          ".account-content .skeleton-grid, .account-content .skeleton",
        ),
      ).toHaveCount(0);
      await expect
        .poll(() =>
          page
            .locator(".account-content img")
            .evaluateAll((nodes) =>
              nodes.every(
                (node) =>
                  node instanceof HTMLImageElement &&
                  node.complete &&
                  node.naturalWidth > 0,
              ),
            ),
        )
        .toBe(true);
      await fits(page, width);
      if (process.env.E2E_SCREENSHOTS_DIR) {
        await mkdir(process.env.E2E_SCREENSHOTS_DIR, { recursive: true });
        await page.screenshot({
          path: join(
            process.env.E2E_SCREENSHOTS_DIR,
            `${width}-${path.replaceAll("/", "-")}.png`,
          ),
          fullPage: true,
        });
      }
    }
    await page.goto("/account/address");
    await page
      .getByRole("button", { name: "+ Thêm địa chỉ", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await fits(page, width);
    expect(errors).toEqual([]);
  });
