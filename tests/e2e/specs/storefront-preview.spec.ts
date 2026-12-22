import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

test("home routes to the shared catalog, categories and product detail on mobile", async ({
  page,
}) => {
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
  await expect(page).toHaveURL(/\/products\/veloaxis-trail-x\?variant=/);
  await expect(
    page.getByRole("heading", { name: "VeloAxis Trail X", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Đường dẫn" })
    .getByRole("link", { name: "Sản phẩm" })
    .click();
  await expect(page).toHaveURL(/sale_only=true/);
  await page.goBack();
  await page.goBack();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("home hides empty collections and shows a retry when the catalog fails", async ({
  page,
}) => {
  const fixtures = "**/features/catalog/fixtures/products.ts";
  await page.route(fixtures, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: 'export const categories = [{ id: "road", name: "Đường trường", kind: "BIKE" }]; export const products = [];',
    }),
  );
  await page.goto("/");
  await expect(
    page.getByRole("status", { name: "Đang tải sản phẩm" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Khám phá theo danh mục" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Sản phẩm đang giảm giá" }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Khám phá xe đạp" }),
  ).toBeVisible();
  await page.unroute(fixtures);
  await page.route(fixtures, (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("alert")).toContainText("Chưa tải được sản phẩm");
  await expect(page.getByRole("button", { name: "Thử lại" })).toBeVisible();
});

test("login guards the account and validates credentials before opening a preview", async ({
  page,
}) => {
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
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.reload();
  await expect(page).toHaveURL(/\/login$/);
});

test("register preview presents field errors and returns to login", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByRole("link", { name: "Đăng ký" }).click();
  await expect(page).toHaveURL(/\/register$/);
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByLabel("Tên đăng nhập")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(4);
  await page.getByLabel("Tên đăng nhập").fill("velotest");
  await page.getByLabel("Email").fill("velo@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Test1234!");
  await page.getByLabel("Nhập lại mật khẩu").fill("Mismatch1234!");
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByRole("alert")).toContainText("Nhập lại cùng mật khẩu");
  await page.getByLabel("Nhập lại mật khẩu").fill("Test1234!");
  await page.getByRole("button", { name: "Đăng ký" }).click();
  await expect(page.getByRole("status")).toContainText("Biểu mẫu hợp lệ");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("link", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test("social previews support profile updates, avatar errors, email verification and logout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");
  await page.getByRole("button", { name: "Google", exact: true }).click();
  await expect(page.getByLabel("Họ và tên")).toHaveValue("Lê Minh");
  await expect(page.getByText("Email đã được xác minh.")).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page.getByRole("button", { name: "Facebook", exact: true }).click();
  await expect(
    page.getByText("Thêm và lưu địa chỉ email để xác minh."),
  ).toBeVisible();
  await page.getByLabel("Họ và tên").fill("VeloAxis Test");
  await page.getByLabel("Email", { exact: true }).fill("preview@example.com");
  await page.getByLabel("Số điện thoại").fill("0123456789");
  const avatar = page.getByLabel("Chọn ảnh đại diện");
  await avatar.setInputFiles(
    fileURLToPath(
      new URL(
        "../../../frontend/public/storefront/auth-cyclist.jpg",
        import.meta.url,
      ),
    ),
  );
  const avatarImage = page.getByRole("img", { name: "Ảnh đại diện" });
  await expect(avatarImage).toHaveAttribute("src", /^blob:/);
  await avatar.setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("not an image"),
  });
  await expect(page.getByRole("alert")).toContainText("Không đọc được ảnh này");
  await expect(avatarImage).toBeVisible();
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(
    page.getByText("Đã lưu thay đổi trong phiên xem trước."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Tạo mã xác minh mẫu" }).click();
  await page.getByLabel("Mã xác minh", { exact: true }).fill("000000");
  await page
    .getByRole("button", { name: "Xác minh email", exact: true })
    .click();
  await expect(page.getByText("Mã xác minh không đúng.")).toBeVisible();
  await page.getByLabel("Mã xác minh", { exact: true }).fill("123456");
  await page
    .getByRole("button", { name: "Xác minh email", exact: true })
    .click();
  await expect(page.getByText("Email đã được xác minh.")).toBeVisible();
  await page
    .getByRole("navigation", { name: "Điều hướng chính" })
    .getByRole("link", { name: "Trang chủ" })
    .click();
  await page.getByRole("link", { name: "Tài khoản", exact: true }).click();
  await expect(page.getByLabel("Họ và tên")).toHaveValue("VeloAxis Test");
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "preview@example.com",
  );
  await expect(page.getByLabel("Số điện thoại")).toHaveValue("0123456789");
  await expect(avatarImage).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByLabel("Email", { exact: true }).fill("updated@example.com");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(
    page.getByRole("button", { name: "Tạo mã xác minh mẫu" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole("button", { name: "Facebook", exact: true }).click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("");
  await expect(avatarImage).toHaveCount(0);
});
