import { expect, test, type Page } from "@playwright/test";

import type { components } from "../../../frontend/packages/api-client/generated/schema";

type MockUser = components["schemas"]["UserMe"];

async function mockAuthApi(
  page: Page,
  options: {
    initialUser?: MockUser | null;
    providers?: { google: boolean; facebook: boolean };
  } = {},
) {
  let currentUser: MockUser | null = options.initialUser ?? null;
  const providers = options.providers ?? { google: true, facebook: true };

  await page.route("**/api/v1/auth/providers", (route) =>
    route.fulfill({ json: providers }),
  );

  await page.route("**/api/v1/me", async (route) => {
    if (route.request().method() === "GET") {
      if (!currentUser) {
        return route.fulfill({
          status: 401,
          json: {
            code: "HTTP_401",
            message: "Vui lòng đăng nhập để tiếp tục.",
          },
        });
      }
      return route.fulfill({ json: currentUser });
    }
    if (route.request().method() === "PATCH") {
      if (!currentUser) {
        return route.fulfill({
          status: 401,
          json: {
            code: "HTTP_401",
            message: "Vui lòng đăng nhập để tiếp tục.",
          },
        });
      }
      const body = route.request().postDataJSON() as Record<string, string>;
      const nextEmail = body.email?.trim().toLowerCase() ?? currentUser.email;
      const emailChanged = nextEmail !== (currentUser.email ?? null);
      currentUser = {
        ...currentUser,
        full_name: body.full_name?.trim() || currentUser.full_name,
        phone: body.phone?.trim() ?? currentUser.phone,
        email: nextEmail,
        email_verified: emailChanged ? false : currentUser.email_verified,
      };
      return route.fulfill({ json: currentUser });
    }
    return route.continue();
  });

  await page.route("**/api/v1/auth/register/send-otp", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      email: "dung@example.com",
    });
    return route.fulfill({
      json: { message: "Đã gửi mã OTP. Mã có hiệu lực trong 5 phút." },
    });
  });
  await page.route("**/api/v1/auth/register", async (route) => {
    const body = route.request().postDataJSON() as {
      otp_code: string;
      confirm_password: string;
      username: string;
      email: string;
      password: string;
    };
    expect(body).not.toHaveProperty("full_name");
    expect(body.otp_code).toBe("012345");
    expect(body.confirm_password).toBe(body.password);
    if (body.username.toLowerCase() === "taken") {
      return route.fulfill({
        status: 409,
        json: { code: "HTTP_409", message: "Tên đăng nhập đã tồn tại." },
      });
    }
    currentUser = {
      id: "11111111-1111-1111-1111-111111111111",
      username: body.username.toLowerCase(),
      full_name: null,
      has_password: true,
      linked_providers: [],
      email: body.email.toLowerCase(),
      email_verified: true,
      phone: "",
      role: "CUSTOMER",
      status: "ACTIVE",
      avatar_url: null,
      default_address: null,
    };
    return route.fulfill({ status: 201, json: currentUser });
  });

  await page.route("**/api/v1/auth/login", async (route) => {
    const body = route.request().postDataJSON() as {
      username: string;
      password: string;
    };
    if (body.username === "demo" && body.password === "VeloAxis123!") {
      currentUser = {
        id: "22222222-2222-2222-2222-222222222222",
        username: "demo",
        full_name: "Nguyễn An",
        has_password: true,
        linked_providers: [],
        email: "demo@example.test",
        email_verified: true,
        phone: "0901234567",
        role: "CUSTOMER",
        status: "ACTIVE",
        avatar_url: null,
        default_address: null,
      };
      return route.fulfill({ status: 200, json: currentUser });
    }
    return route.fulfill({
      status: 401,
      json: {
        code: "HTTP_401",
        message: "Tên đăng nhập hoặc mật khẩu không đúng.",
      },
    });
  });

  await page.route("**/api/v1/auth/logout", (route) => {
    currentUser = null;
    return route.fulfill({ status: 204, body: "" });
  });
}

test("storefront logos load and link back home", async ({ page }) => {
  await mockAuthApi(page);
  for (const area of ["banner", "contentinfo"] as const) {
    await page.goto("/products");
    const logo = page.getByRole(area).getByRole("link", {
      name: "VeloAxis — Trang chủ",
    });
    await expect(logo).toBeVisible();
    await logo
      .locator("img")
      .evaluate((image: HTMLImageElement) => image.decode());
    await logo.click();
    await expect(page).toHaveURL("/");
  }
});

test("home routes to the shared catalog, categories and product detail on mobile", async ({
  page,
}) => {
  await mockAuthApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("link", { name: "Khám phá xe đạp" }).click();
  await expect(page).toHaveURL(/\/products\?kind=BIKE$/);

  await page.goBack();
  const categories = page.getByRole("region", {
    name: "Khám phá theo danh mục",
  });
  await categories.getByRole("link", { name: "Xe đạp địa hình" }).click();
  await expect(page).toHaveURL(/kind=BIKE&category_id=mtb/);
  await expect(page.getByRole("heading", { name: "2 sản phẩm" })).toBeVisible();

  await page.goBack();
  const sales = page.getByRole("region", { name: "Sản phẩm đang giảm giá" });
  await sales
    .getByRole("link", { name: "VeloAxis Trail X", exact: true })
    .click();
  await expect(page).toHaveURL(
    /\/products\/veloaxis-trail-x\?variant_id=veloaxis-trail-x-black-m$/,
  );
  await expect(
    page.getByRole("heading", { name: "VeloAxis Trail X", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("all R1 sale card links open the matching SKU and survive reload", async ({
  page,
}) => {
  await mockAuthApi(page);
  for (const name of ["Xem ảnh và chi tiết VeloAxis R1", "VeloAxis R1"]) {
    await page.goto("/");
    const sale = page.getByRole("region", { name: "Sản phẩm đang giảm giá" });
    const card = sale.getByRole("article").filter({
      has: page.getByRole("heading", { name: "VeloAxis R1", exact: true }),
    });
    await expect(card).toContainText("20.900.000");
    await card.getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(
      /\/products\/veloaxis-r1\?variant_id=r1-green-m$/,
    );
    await expect(page.getByRole("button", { name: "Mua ngay" })).toBeEnabled();
  }
});

for (const width of [320, 390, 768, 1440]) {
  test(`auth and profile layouts stay responsive without overflow at ${width}px`, async ({
    page,
  }) => {
    await mockAuthApi(page);
    await page.setViewportSize({ width, height: 900 });

    await page.goto("/login");
    await expect(
      page.getByRole("button", { name: "Đăng nhập với Google" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Đăng nhập với Facebook" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
    await expect(page).toHaveURL(/\/register$/);
    await expect(page.getByLabel("Họ và tên")).toHaveCount(0);
    await expect(page.getByLabel("Mã OTP (6 số)")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Đăng ký bằng Google" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Đăng ký bằng Facebook" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("register validates fields, handles duplicate 409, and opens redesigned account profile", async ({
  page,
}) => {
  await mockAuthApi(page);
  await page.goto("/register");

  const submit = page.getByRole("button", { name: "Đăng ký", exact: true });
  await submit.click();
  await expect(page.getByLabel("Tên đăng nhập")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(5);

  await page.getByLabel("Tên đăng nhập").fill("taken");
  await page.getByLabel("Email").fill("dung@example.com");
  await page.getByRole("button", { name: "Gửi mã OTP" }).click();
  await expect(page.getByRole("button", { name: /Gửi lại/ })).toBeDisabled();
  await page.getByLabel("Mã OTP (6 số)").fill("012345");
  const confirm = page.getByLabel("Nhập lại mật khẩu", { exact: true });
  await confirm.fill("notmatching");
  await page.getByRole("button", { name: "Hiện mật khẩu nhập lại" }).click();
  await expect(confirm).toHaveAttribute("type", "text");
  await submit.click();
  await expect(page.getByText("Mật khẩu nhập lại không khớp.")).toBeVisible();
  await confirm.fill("VeloAxis123!");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("VeloAxis123!");
  await submit.click();
  await expect(page.getByRole("alert")).toContainText(
    "Tên đăng nhập đã tồn tại",
  );

  await page.getByLabel("Tên đăng nhập").fill("minhdung");
  await submit.click();
  await expect(page).toHaveURL(/\/account$/);

  await expect(
    page.getByRole("heading", { name: "Thông tin tài khoản" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "minhdung" })).toBeVisible();
  await expect(page.getByText("Đã xác minh")).toBeVisible();
  await expect(page.getByLabel("Họ và tên")).toHaveValue("");
  const menu = page.getByRole("navigation", { name: "Menu tài khoản" });
  await expect(
    menu.getByRole("link", { name: "Thông tin tài khoản" }),
  ).toBeVisible();
  await expect(menu.getByRole("link", { name: "Sổ địa chỉ" })).toBeVisible();
  await expect(
    menu.getByRole("link", { name: "Đơn hàng của tôi" }),
  ).toBeVisible();
  await expect(
    menu.getByRole("link", { name: "Sản phẩm yêu thích" }),
  ).toBeVisible();

  await expect(page.getByText("Địa chỉ mặc định")).toBeVisible();
  await expect(page.getByText("Chưa thêm")).toBeVisible();
  await expect(page.getByRole("link", { name: "+ Thêm" })).toHaveAttribute(
    "href",
    "/account/address",
  );
});

test("login, profile update, email preserved, and logout work end-to-end", async ({
  page,
}) => {
  await mockAuthApi(page);
  await page.goto("/account");
  await expect(page).toHaveURL(/\/login$/);

  await page.getByLabel("Tên đăng nhập").fill("demo");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Hiện mật khẩu" }).click();
  await expect(page.getByLabel("Mật khẩu", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("không đúng");

  await page.getByLabel("Mật khẩu", { exact: true }).fill("VeloAxis123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/account$/);

  await expect(page.getByLabel("Họ và tên")).toHaveValue("Nguyễn An");
  await expect(page.getByText("Đã xác minh")).toBeVisible();

  const patches:unknown[]=[];
  page.on("request",r=>{if(r.method()==="PATCH"&&r.url().endsWith("/me"))patches.push(r.postDataJSON())});
  const edit=page.getByRole("button",{name:/Chỉnh sửa/});
  await expect(page.getByLabel("Họ và tên")).not.toBeEditable();
  await edit.click();
  await page.getByLabel("Họ và tên").fill("Nháp");
  await page.getByRole("button",{name:"Hủy",exact:true}).click();
  await expect(edit).toBeFocused();
  expect(patches).toHaveLength(0);
  await edit.click();
  await page.getByLabel("Họ và tên").fill("Nguyễn Minh An");
  await page.getByLabel("Số điện thoại").fill("0988777666");
  await expect(page.getByLabel("Email", { exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();

  await expect(
    page.getByText("Đã lưu thay đổi thông tin tài khoản."),
  ).toBeVisible();
  expect(patches).toEqual([{full_name:"Nguyễn Minh An",phone:"0988777666"}]);
  await expect(page.getByText("Đã xác minh")).toBeVisible();

  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("social customer sets a password then can remove their last provider", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const social: MockUser = {
    id: "33333333-3333-3333-3333-333333333333",
    username: "google_bin02",
    full_name: null,
    email: "social@example.test",
    email_verified: true,
    phone: "",
    role: "CUSTOMER",
    status: "ACTIVE",
    avatar_url: null,
    default_address: null,
    has_password: false,
    linked_providers: ["google"],
  };
  await mockAuthApi(page, { initialUser: social });
  const updated = { ...social, username: "bin02", has_password: true };
  await page.route("**/api/v1/me/password/send-otp", (route) => {
    expect(route.request().headers()["x-requested-with"]).toBe("VeloAxis");
    return route.fulfill({ json: { message: "Đã gửi mã OTP." } });
  });
  await page.route("**/api/v1/me/password", (route) => {
    const req = route.request();
    expect(req.headers()["x-requested-with"]).toBe("VeloAxis");
    expect(req.postDataJSON()).toEqual({
      new_username: "bin02",
      otp_code: "012345",
      new_password: "Test-Change!02",
      confirm_password: "Test-Change!02",
    });
    return route.fulfill({ json: updated });
  });
  await page.route("**/api/v1/me/social/google", (route) => {
    expect(route.request().method()).toBe("DELETE");
    expect(route.request().headers()["x-requested-with"]).toBe("VeloAxis");
    return route.fulfill({ json: { ...updated, linked_providers: [] } });
  });
  await page.goto("/account?linked=google");
  const remove = page.getByRole("button", { name: "Hủy liên kết Google" });
  await expect(remove).toBeDisabled();
  const setup = page.getByRole("button", { name: "Thiết lập mật khẩu" });
  await setup.click();
  await expect(page.getByLabel("Mật khẩu hiện tại")).toHaveCount(0);
  await page.getByLabel("Tên đăng nhập mới (tùy chọn)").fill("bin02");
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("Test-Change!02");
  await page
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Test-Change!02");
  await page.getByRole("button", { name: "Gửi mã OTP" }).click();
  await expect(page.getByRole("button", { name: /Gửi lại/ })).toBeDisabled();
  await page.getByLabel("Mã OTP (6 số)").fill("012345");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await setup.click();
  await expect(remove).toBeEnabled();
  await remove.click();
  await page.getByRole("button", { name: "Xác nhận hủy" }).click();
  await expect(page.getByText("Đã hủy liên kết Google.")).toBeVisible();
  await page.route("**/api/v1/auth/facebook?intent=link", (route) =>
    route.fulfill({
      status: 302,
      headers: { Location: "/account?linked=facebook" },
    }),
  );
  await page.getByRole("button", { name: "Liên kết Facebook" }).click();
  await expect(page).toHaveURL(/account\?linked=facebook$/);
});

test("recovery handles invalid links and a social email collision explains explicit linking", async ({
  page,
}) => {
  await mockAuthApi(page);
  await page.goto("/login?oauth_error=email_exists&provider=facebook");
  await expect(page.getByRole("alert")).toContainText(
    "đăng nhập bằng mật khẩu",
  );
  await page.goto("/reset-password");
  await expect(page.getByRole("alert")).toContainText("Thiếu mã khôi phục");
  await page.getByRole("link", { name: "Yêu cầu liên kết mới" }).click();
  await expect(page).toHaveURL(/forgot-password$/);
  await page.route("**/api/v1/auth/password/reset", (route) =>
    route.fulfill({ status: 400, json: { message: "Liên kết đã hết hạn." } }),
  );
  await page.goto("/reset-password?token=expired");
  await expect(page).toHaveURL(/reset-password$/);
  await page.getByLabel("Mật khẩu mới", { exact: true }).fill("Example02!");
  await page
    .getByLabel("Nhập lại mật khẩu", { exact: true })
    .fill("Example02!");
  await page.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
  await expect(page.getByRole("alert")).toHaveText("Liên kết đã hết hạn.");
});
