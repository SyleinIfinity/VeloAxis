import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, username: string) {
  await page.goto("/login?return_to=%2Faccount");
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
    await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).fill("ha noi");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).press("ArrowDown");
  await dialog.getByLabel("Tỉnh/Thành phố", {exact:true}).press("Enter");
    await dialog.getByLabel("Phường/Xã", {exact:true}).fill("ba dinh");
  await dialog.getByLabel("Phường/Xã", {exact:true}).press("ArrowDown");
  await dialog.getByLabel("Phường/Xã", {exact:true}).press("Enter");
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
  await expect(page.getByRole("link", { name: "Theo dõi đơn hàng →" })).toHaveCount(0);
  await page.goto(`/account/orders/${orderId}/tracking`);
  await expect(page.locator(".order-timeline strong")).toHaveText([
    "Đã hủy",
    "Chờ thanh toán",
  ]);
  const logoutResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/auth/logout" &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Đăng xuất", exact: true }).click();
  expect((await logoutResponse).ok()).toBeTruthy();
  await expect(page).toHaveURL(/\/login$/);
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

test("OTP registration, password change, reset and login with real API and a local SendMail receiver", async ({
  page,
}) => {
  const { createServer } = await import("node:http");
  const email = "auth02@example.test";
  const messages = new Map<string, { otp_code?: string; reset_url?: string }>();
  const receiver = createServer(async (request, response) => {
    if (request.url !== "/v1/send-mail" || request.method !== "POST") {
      response.writeHead(404).end();
      return;
    }
    let raw = "";
    for await (const chunk of request) raw += chunk;
    const mail = JSON.parse(raw);
    if (
      mail.version !== 1 ||
      mail.environment !== "test" ||
      mail.recipient !== email
    ) {
      response.writeHead(422).end();
      return;
    }
    messages.set(mail.event_type, mail.template_data);
    response.writeHead(200, { "Content-Type": "application/json" });
    response.end(
      JSON.stringify({
        outbox_id: mail.outbox_id,
        status: "PROVIDER_ACCEPTED",
      }),
    );
  });
  await new Promise<void>((resolve, reject) => {
    receiver.once("error", reject);
    receiver.listen(18082, "127.0.0.1", resolve);
  });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  async function enterCode(event: string) {
    await button("Gửi mã OTP").click();
    await expect(page.getByRole("button", { name: /Gửi lại/ })).toBeDisabled();
    const code = messages.get(event)?.otp_code;
    if (!code || !/^[0-9]{6}$/.test(code))
      throw new Error("Missing six-digit OTP");
    await field("Mã OTP (6 số)").fill(code);
  }
  const fillPassword = async (password: string) => {
    await field("Mật khẩu mới").fill(password);
    await field("Nhập lại mật khẩu").fill(password);
  };
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/register");
    await field("Tên đăng nhập").fill("bin02");
    await field("Email").fill(email);
    await enterCode("EMAIL_VERIFY");
    await field("Mật khẩu").fill("Test-Register!02");
    await field("Nhập lại mật khẩu").fill("Test-Register!02");
    await button("Đăng ký").click();
    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByText("Đã xác minh")).toBeVisible();
    await button("Đổi mật khẩu").click();
    await field("Mật khẩu hiện tại").fill("Test-Register!02");
    await fillPassword("Test-Change!02");
    await enterCode("PASSWORD_CHANGE_OTP");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    await button("Đổi mật khẩu").click();
    await expect(page.getByText(/Đã lưu mật khẩu cho bin02/)).toBeVisible();
    await button("Đăng xuất").click();
    await page.getByRole("link", { name: "Quên mật khẩu?" }).click();
    await field("Email").fill(email);
    await button("Gửi liên kết").click();
    await expect(page.getByText(/Nếu email khớp/)).toBeVisible();
    await expect.poll(() => messages.has("PASSWORD_RESET")).toBe(true);
    const link = new URL(messages.get("PASSWORD_RESET")!.reset_url!);
    expect(link.origin).toBe("https://veloaxis.liems.io.vn");
    await page.goto(link.pathname + link.search);
    await expect(page).toHaveURL(/\/reset-password$/);
    await fillPassword("Test-Recover!02");
    await button("Lưu mật khẩu mới").click();
    await expect(page.getByText(/Đã đặt lại mật khẩu/)).toBeVisible();
    await page.getByRole("link", { name: /Quay lại đăng nhập/ }).click();
    await field("Tên đăng nhập").fill("bin02");
    await field("Mật khẩu").fill("Test-Recover!02");
    await button("Đăng nhập").click();
    await expect(page).toHaveURL(/\/account$/);
  } finally {
    receiver.close();
  }
});
