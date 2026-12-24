import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill("E2eAccount123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);
}

test("real session and PostgreSQL: addresses, profile, favorite, cancellation, tracking and cross-owner rejection", async ({
  page,
}) => {
  await login(page, "account-e2e");
  await page.goto("/account/address");
  await expect(page.getByText("Chưa có địa chỉ nào.")).toBeVisible();
  for (const line of ["12 Lê Lợi", "99 Lê Lợi"]) {
    await page
      .getByRole("button", { name: "+ Thêm địa chỉ", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Số nhà, đường").fill(line);
    await dialog
      .getByLabel("Tỉnh/Thành phố", { exact: true })
      .selectOption("01");
    await dialog.getByLabel("Phường/Xã", { exact: true }).selectOption("00004");
    await dialog.getByRole("button", { name: "Lưu địa chỉ" }).click();
    await expect(dialog).toBeHidden();
  }
  await page
    .locator(".address-card")
    .filter({ hasText: "99 Lê Lợi" })
    .getByRole("button", { name: "Đặt mặc định" })
    .click();
  await page.goto("/account");
  await expect(page.locator(".profile-default-address-value")).toContainText(
    "99 Lê Lợi",
  );
  const addressList = await page.request.get("/api/v1/me/addresses");
  const addresses = await addressList.json();
  const ownAddress = addresses[0].id;
  await page.goto("/products/veloaxis-r1?variant_id=r1-green-m");
  await page.getByRole("button", { name: "Lưu yêu thích" }).click();
  await expect(
    page.getByRole("button", { name: "Đã yêu thích" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto("/account/favorites");
  await expect(page.locator(".favorite-card")).toHaveCount(1);
  await page.reload();
  await expect(page.locator(".favorite-card")).toContainText("20.900.000");
  const orderId = "03000000-0000-0000-0000-000000000001";
  await page.goto(`/account/orders/${orderId}`);
  await page.getByRole("button", { name: "Hủy đơn", exact: true }).click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.locator(".order-timeline strong").first()).toHaveText(
    "Đã hủy",
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Hủy đơn", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Theo dõi đơn hàng →" }).click();
  await expect(page.locator(".order-timeline strong")).toHaveText([
    "Đã hủy",
    "Chờ thanh toán",
  ]);
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  await login(page, "account-other");
  for (const [path, text] of [
    ["orders", "Bạn chưa có đơn hàng"],
    ["address", "Chưa có địa chỉ nào."],
    ["favorites", "Bạn chưa lưu sản phẩm nào"],
  ]) {
    await page.goto(`/account/${path}`);
    await expect(page.getByText(text)).toBeVisible();
  }
  await page.goto(`/account/orders/${orderId}`);
  await expect(page.getByRole("alert")).toContainText(
    "Không tìm thấy đơn hàng",
  );
  const forbidden = await page.request.delete(
    `/api/v1/me/addresses/${ownAddress}`,
    { headers: { "X-Requested-With": "VeloAxis" } },
  );
  expect(forbidden.status()).toBe(404);
});
