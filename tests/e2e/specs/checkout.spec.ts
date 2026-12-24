import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/checkoutAuth";

// SPA navigation preserves the checkout return state and local order draft.
async function visit(page: Page, url: string, state?: unknown) {
  await page.evaluate(
    ([url, state]) => {
      history.pushState({ usr: state, key: "t", idx: 1 }, "", url as string);
      dispatchEvent(new PopStateEvent("popstate", { state: history.state }));
    },
    [url, state] as const,
  );
}

test("server-verified email offers a way back to checkout; unsafe targets are ignored", async ({
  page,
  checkoutAuth,
}) => {
  await page.goto("/login");
  await visit(page, "/login", { from: "https://evil.example/checkout" });
  await page
    .getByRole("button", { name: "Đăng nhập với Facebook", exact: true })
    .click();
  await expect(page).toHaveURL(/\/account$/);
  await visit(page, "/account", {
    from: "/checkout?variant_id=r1-green-m&quantity=2",
  });
  await page.getByLabel("Email", { exact: true }).fill("fb@example.com");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(
    page.getByRole("link", { name: "Quay lại thanh toán" }),
  ).toHaveCount(0);
  checkoutAuth.verifyEmail("fb@example.com");
  await page.reload();
  await expect(
    page.getByRole("link", { name: "Quay lại thanh toán" }),
  ).toHaveAttribute("href", "/checkout?variant_id=r1-green-m&quantity=2");
});

const selection = "/checkout?variant_id=r1-green-m&quantity=2";

async function signIn(page: Page) {
  await page.getByLabel("Tên đăng nhập").fill("demo");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("VeloAxis123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}

async function openCheckout(page: Page, url = selection) {
  await page.goto(url);
  await signIn(page);
}

async function fillForm(page: Page) {
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await page.getByLabel("Tỉnh/Thành phố").fill("Đà Nẵng");
  await page.getByLabel("Phường/Xã").fill("Hải Châu");
  await page.getByLabel("Số nhà, đường").fill("1 Bạch Đằng");
}

const orderCount = (page: Page) =>
  page.evaluate(
    () =>
      JSON.parse(sessionStorage.getItem("veloaxis.orders") ?? '{"orders":[]}')
        .orders.length as number,
  );

test("buy now keeps the selection through sign-in", async ({ page }) => {
  await page.goto("/products/veloaxis-r1");
  await page.getByRole("button", { name: "Xanh", exact: true }).click();
  await page
    .getByRole("spinbutton", { name: "Số lượng", exact: true })
    .fill("2");
  await page.getByRole("button", { name: "Mua ngay" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await signIn(page);
  await expect(page).toHaveURL(/checkout\?variant_id=r1-green-m&quantity=2$/);
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("Xanh");
  await expect(summary).toContainText("41.800.000");
  await expect(page.getByText("an@example.com")).toBeVisible();
});

test("missing or absurd selection points back to the catalog", async ({
  page,
}) => {
  for (const url of [
    "/checkout",
    "/checkout?variant_id=r1-green-m&quantity=0",
    "/checkout?variant_id=r1-green-m&quantity=999999999999999999",
  ]) {
    await page.goto(url);
    await expect(
      page.getByRole("link", { name: "Quay lại sản phẩm" }),
    ).toBeVisible();
  }
});

test("field errors keep typed data", async ({ page }) => {
  await openCheckout(page);
  await page.getByLabel("Tỉnh/Thành phố").fill("Đà Nẵng");
  await page.getByRole("button", { name: "Đặt hàng và thanh toán" }).click();
  await expect(page.getByLabel("Số điện thoại")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(3);
  await expect(page.getByLabel("Tỉnh/Thành phố")).toHaveValue("Đà Nẵng");
  expect(await orderCount(page)).toBe(0);
});

test("changed price needs a second confirmation", async ({ page }) => {
  await openCheckout(page, `${selection}&mock=price_changed`);
  await fillForm(page);
  await page.getByRole("button", { name: "Đặt hàng và thanh toán" }).click();
  await expect(page.getByRole("alert")).toContainText("Giá đã thay đổi");
  await expect(
    page.getByRole("region", { name: "Đơn hàng của bạn" }),
  ).toContainText("20.900.000");
  await expect(
    page.getByRole("region", { name: "Đơn hàng của bạn" }),
  ).toContainText("42.800.000");
  expect(await orderCount(page)).toBe(0);
  await page
    .getByRole("button", { name: "Xác nhận giá mới và đặt hàng" })
    .click();
  await expect(page).toHaveURL(/mock-payment/);
  expect(await orderCount(page)).toBe(1);
});

test("out of stock and unavailable block ordering", async ({ page }) => {
  await openCheckout(page, `${selection}&mock=out_of_stock`);
  await fillForm(page);
  await page.getByRole("button", { name: "Đặt hàng và thanh toán" }).click();
  await expect(page.getByRole("alert")).toContainText("không đủ hàng");
  await expect(
    page.getByRole("button", { name: "Đặt hàng và thanh toán" }),
  ).toBeDisabled();
  await visit(page, `${selection}&mock=unavailable`);
  await expect(page.getByRole("alert")).toContainText("ngừng bán");
  expect(await orderCount(page)).toBe(0);
});

test("double submit creates one order; failed redirect reopens it", async ({
  page,
}) => {
  await openCheckout(page, `${selection}&mock=redirect_error`);
  await fillForm(page);
  await page.getByRole("button", { name: "Đặt hàng và thanh toán" }).dblclick();
  await expect(page.getByRole("alert")).toContainText("Đơn đã được tạo");
  expect(await orderCount(page)).toBe(1);
  await expect(
    page.getByRole("button", { name: "Đặt hàng và thanh toán" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Mở lại thanh toán" }).click();
  await expect(page).toHaveURL(/mock-payment/);
  expect(await orderCount(page)).toBe(1);
});

async function placeOrder(page: Page) {
  await openCheckout(page);
  await fillForm(page);
  await page.getByRole("button", { name: "Đặt hàng và thanh toán" }).click();
  await expect(
    page.getByRole("heading", { name: "Thanh toán mô phỏng" }),
  ).toBeVisible();
}

for (const [button, heading, canPay] of [
  ["Thành công", "Thanh toán thành công", false],
  ["Thất bại", "Thanh toán thất bại", true],
  ["Hủy đơn", "Đơn đã hủy", false],
  ["Hết hạn", "Đơn đã hết hạn", false],
  ["Cần đối soát", "Cần đối soát", false],
  ["Đang xử lý", "Đang xác nhận thanh toán", false],
  ["Rời trang", "Đang xác nhận thanh toán", true],
] as const) {
  test(`result after "${button}"`, async ({ page }) => {
    await placeOrder(page);
    await page.getByRole("button", { name: button, exact: true }).click();
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByText(/VA-[0-9A-F]{8}/)).toBeVisible();
    await expect(page.getByText("41.800.000")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Thanh toán lại" }),
    ).toHaveCount(canPay ? 1 : 0);
    await expect(
      page.getByRole("link", { name: "Chi tiết đơn" }),
    ).toHaveAttribute("href", /\/account\/orders\//);
  });
}

test("back from payment restores the form and keeps one order", async ({
  page,
}) => {
  await placeOrder(page);
  await page.goBack();
  await expect(page.getByLabel("Số điện thoại")).toHaveValue("0901234567");
  await expect(page.getByLabel("Tỉnh/Thành phố")).toHaveValue("Đà Nẵng");
  await page.getByRole("button", { name: "Đặt hàng và thanh toán" }).click();
  await expect(page).toHaveURL(/mock-payment/);
  expect(await orderCount(page)).toBe(1);
});

test("finished order cannot be paid again and is hidden from other accounts", async ({
  page,
}) => {
  await placeOrder(page);
  const paymentUrl = new URL(page.url()).pathname;
  await page.getByRole("button", { name: "Thành công", exact: true }).click();
  await visit(page, paymentUrl);
  await expect(page).toHaveURL(/checkout\/result/);
  const resultUrl = new URL(page.url()).pathname;
  await page.locator(".header-account").click();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page
    .getByRole("button", { name: "Đăng nhập với Google", exact: true })
    .click();
  await visit(page, resultUrl);
  await expect(
    page.getByRole("heading", { name: "Không tìm thấy đơn" }),
  ).toBeVisible();
});

test("pending result rechecks automatically and fits mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await placeOrder(page);
  await page.getByRole("button", { name: "Đang xử lý", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Đang xác nhận thanh toán" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.evaluate(() => {
    const db = JSON.parse(sessionStorage.getItem("veloaxis.orders")!);
    db.orders[0].status = "CONFIRMED";
    db.orders[0].payment_status = "SUCCEEDED";
    sessionStorage.setItem("veloaxis.orders", JSON.stringify(db));
  });
  await expect(
    page.getByRole("heading", { name: "Thanh toán thành công" }),
  ).toBeVisible({ timeout: 8000 });
});

test("checkout pages keep spacing from header and footer and a page-sized title", async ({
  page,
}) => {
  await placeOrder(page);
  const gaps = () =>
    page.evaluate(() => {
      const box = (s: string) =>
        document.querySelector(s)!.getBoundingClientRect();
      const card = box(".checkout-page .profile-card");
      return {
        top: card.top - box(".site-header").bottom,
        bottom: box(".site-footer").top - card.bottom,
        title: parseFloat(
          getComputedStyle(document.querySelector("h1")!).fontSize,
        ),
      };
    });
  const result = await gaps();
  expect(result.top).toBeGreaterThanOrEqual(24);
  expect(result.bottom).toBeGreaterThanOrEqual(24);
  expect(result.title).toBeLessThanOrEqual(36);
});

const submitOrder = (page: Page) =>
  page.getByRole("button", { name: "Đặt hàng và thanh toán" }).click();

test("an earlier finished order is not shown as the new purchase", async ({
  page,
}) => {
  await placeOrder(page);
  await page.getByRole("button", { name: "Đang xử lý", exact: true }).click();
  await visit(page, selection);
  await page.evaluate(() => {
    const db = JSON.parse(sessionStorage.getItem("veloaxis.orders")!);
    db.orders[0].status = "CONFIRMED";
    db.orders[0].payment_status = "SUCCEEDED";
    db.orders[0].checkout_eligible = false;
    sessionStorage.setItem("veloaxis.orders", JSON.stringify(db));
  });
  await fillForm(page);
  await submitOrder(page);
  await expect(page.getByRole("alert")).toContainText("Bạn đã có đơn");
  await expect(page.getByRole("link", { name: "Xem đơn đó" })).toBeVisible();
  expect(await orderCount(page)).toBe(1);
  await page.getByRole("button", { name: "Đặt đơn mới" }).click();
  await expect(page).toHaveURL(/mock-payment/);
  expect(await orderCount(page)).toBe(2);
});

test("viewing a finished order keeps another pending order's key", async ({
  page,
}) => {
  const single = "/checkout?variant_id=r1-green-m&quantity=1";
  await placeOrder(page);
  await page.getByRole("button", { name: "Thành công", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Thanh toán thành công" }),
  ).toBeVisible();
  const paid = new URL(page.url()).pathname;
  await visit(page, single);
  await fillForm(page);
  await submitOrder(page);
  await page.getByRole("button", { name: "Rời trang", exact: true }).click();
  await visit(page, paid);
  await expect(
    page.getByRole("heading", { name: "Thanh toán thành công" }),
  ).toBeVisible();
  await visit(page, single);
  await fillForm(page);
  await submitOrder(page);
  await expect(page).toHaveURL(/mock-payment/);
  expect(await orderCount(page)).toBe(2);
});

test("fields are marked required and lock once the order exists", async ({
  page,
}) => {
  await openCheckout(page, `${selection}&mock=redirect_error`);
  for (const label of [
    "Họ và tên",
    "Số điện thoại",
    "Tỉnh/Thành phố",
    "Phường/Xã",
    "Số nhà, đường",
  ])
    await expect(page.getByLabel(label)).toHaveAttribute("required", "");
  await expect(page.getByLabel("Ghi chú (tùy chọn)")).not.toHaveAttribute(
    "required",
  );
  await fillForm(page);
  await submitOrder(page);
  await expect(page.getByRole("alert")).toContainText("Đơn đã được tạo");
  await expect(page.getByLabel("Số nhà, đường")).toHaveAttribute(
    "readonly",
    "",
  );
});

test("expired result links back to the exact variant of a single product", async ({
  page,
}) => {
  await placeOrder(page);
  await page.getByRole("button", { name: "Hết hạn", exact: true }).click();
  await expect(page.getByRole("link", { name: "Mua lại" })).toHaveAttribute(
    "href",
    "/products/veloaxis-r1?variant_id=r1-green-m",
  );
});

test("detour through registration keeps the selection", async ({ page }) => {
  await page.goto(selection);
  await page.getByRole("link", { name: "Đăng ký" }).click();
  await page.getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Đăng nhập" })).toBeVisible();
  await signIn(page);
  await expect(page).toHaveURL(/checkout\?variant_id=r1-green-m&quantity=2$/);
});

for (const [provider, email] of [
  ["Google", "linh@example.com"],
  ["Facebook", "khoi@example.com"],
] as const) {
  test(`registering with ${provider} from checkout leads back with the selection`, async ({
    page,
    checkoutAuth,
  }) => {
    await page.goto(selection);
    await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
    await page
      .getByRole("button", { name: `Đăng ký bằng ${provider}`, exact: true })
      .click();
    await expect(
      page.getByText(`Đã tạo tài khoản bằng ${provider}.`),
    ).toBeVisible();
    expect(checkoutAuth.oauthRequests.at(-1)).toEqual({
      provider: provider.toLowerCase(),
      intent: "register",
      returnTo: selection,
    });
    if (provider === "Facebook") {
      await expect(
        page.getByRole("link", { name: "Quay lại thanh toán" }),
      ).toHaveCount(0);
      await page.getByLabel("Email", { exact: true }).fill(email);
      await page.getByRole("button", { name: "Lưu thay đổi" }).click();
      checkoutAuth.verifyEmail(email);
      await page.reload();
    }
    await page.getByRole("link", { name: "Quay lại thanh toán" }).click();
    await expect(page).toHaveURL(/checkout\?variant_id=r1-green-m&quantity=2$/);
    await expect(page.getByText(email)).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Đơn hàng của bạn" }),
    ).toContainText("41.800.000");
  });
}

test("an existing social account found while registering still returns to checkout", async ({
  page,
  checkoutAuth,
}) => {
  checkoutAuth.existingGoogleAccount();
  await page.goto(selection);
  await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
  await page
    .getByRole("button", { name: "Đăng ký bằng Google", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("đã được đăng ký");
  await page.getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await page
    .getByRole("button", { name: "Đăng nhập với Google", exact: true })
    .click();
  await expect(page).toHaveURL(/checkout\?variant_id=r1-green-m&quantity=2$/);
});

test("social accounts do not see each other's orders", async ({ page }) => {
  await placeOrder(page);
  await page.getByRole("button", { name: "Thành công", exact: true }).click();
  const paid = new URL(page.url()).pathname;
  await page.locator(".header-account").click();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.getByRole("link", { name: "Đăng ký" }).click();
  await page
    .getByRole("button", { name: "Đăng ký bằng Google", exact: true })
    .click();
  await expect(page.getByText("Đã tạo tài khoản bằng Google.")).toBeVisible();
  await visit(page, paid);
  await expect(
    page.getByRole("heading", { name: "Không tìm thấy đơn" }),
  ).toBeVisible();
});

test("return-to-checkout button does not touch the profile card", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(selection);
  await page.getByRole("link", { name: "Đăng ký" }).click();
  await page
    .getByRole("button", { name: "Đăng ký bằng Google", exact: true })
    .click();
  await expect(page.getByText("Đã tạo tài khoản bằng Google.")).toBeVisible();
  const button = await page
    .getByRole("link", { name: "Quay lại thanh toán" })
    .boundingBox();
  const card = await page.locator(".profile-card").boundingBox();
  expect(card!.y - (button!.y + button!.height)).toBeGreaterThanOrEqual(12);
});

test("Buy Now through server email verification reaches checkout with the same SKU and quantity", async ({
  page,
  checkoutAuth,
}) => {
  await page.goto("/products/veloaxis-r1");
  await page.getByRole("button", { name: "Xanh", exact: true }).click();
  await page.getByRole("button", { name: "M", exact: true }).click();
  await page
    .getByRole("spinbutton", { name: "Số lượng", exact: true })
    .fill("2");
  await page.getByRole("button", { name: "Mua ngay" }).click();
  await page
    .getByRole("button", { name: "Đăng nhập với Facebook", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Cần xác minh email" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Xác minh email" }).click();
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Thông tin tài khoản",
      exact: true,
    }),
  ).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill("fb@example.com");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(
    page.getByRole("link", { name: "Quay lại thanh toán" }),
  ).toHaveCount(0);
  checkoutAuth.verifyEmail("fb@example.com");
  await page.reload();
  await page.getByRole("link", { name: "Quay lại thanh toán" }).click();
  await expect(page).toHaveURL(/checkout\?variant_id=r1-green-m&quantity=2$/);
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("SKU: r1-green-m");
  await expect(summary).toContainText("Số lượng: 2");
  await expect(summary).toContainText("41.800.000");
});
