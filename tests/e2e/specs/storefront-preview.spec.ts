import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

for (const [width, height] of [
  [390, 844],
  [1440, 980],
]) {
  for (const [provider, existingName, newName] of [
    ["Google", "Lê Minh", "Mai Linh"],
    ["Facebook", "Trần Mai", "Vũ Khôi"],
  ]) {
    test(`${provider} registration and duplicate handling at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/register");

      for (const label of ["Google", "Facebook"]) {
        const button = page.getByRole("button", {
          name: `Đăng ký bằng ${label}`,
          exact: true,
        });
        await expect(button).toBeVisible();
        await expect(button.locator("img")).toHaveAttribute(
          "src",
          `/storefront/sign-in/${label.toLowerCase()}.png`,
        );
      }

      const register = page.getByRole("button", {
        name: `Đăng ký bằng ${provider}`,
      });
      const signIn = page.getByRole("button", {
        name: `Tiếp tục với ${provider}`,
      });
      const picker = page.getByRole("region", {
        name: `Chọn tài khoản ${provider} mẫu`,
      });
      const duplicateLink = page.getByRole("link", {
        name: "Chuyển sang đăng nhập",
      });
      const signOut = page.getByRole("button", {
        name: "Đăng xuất",
        exact: true,
      });

      await register.click();
      await picker
        .getByRole("button", { name: `${existingName} Đã có tài khoản` })
        .click();
      await expect(picker.getByRole("alert")).toContainText(
        `Tài khoản ${provider} này đã tồn tại.`,
      );
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await duplicateLink.click();
      await expect(page).toHaveURL(/\/login$/);
      await signIn.click();
      await expect(page.getByLabel("Họ và tên")).toHaveValue(existingName);
      await signOut.click();

      await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
      await register.click();
      await picker
        .getByRole("button", { name: `${newName} Chưa đăng ký` })
        .click();
      await expect(page).toHaveURL(/\/account$/);
      await expect(
        page.getByText(`Đã tạo tài khoản mẫu bằng ${provider}.`),
      ).toBeVisible();
      await expect(page.getByLabel("Họ và tên")).toHaveValue(newName);
      await signOut.click();

      // The tab keeps demo identity registrations, while a reload clears the profile.
      await page.goto("/register");
      await register.click();
      await picker
        .getByRole("button", { name: `${newName} Đã có tài khoản` })
        .click();
      await expect(picker.getByRole("alert")).toContainText("đã tồn tại");
      await duplicateLink.click();
      await signIn.click();
      await picker
        .getByRole("button", { name: `${newName} Đã có tài khoản` })
        .click();
      await expect(page.getByLabel("Họ và tên")).toHaveValue(newName);
      await expect(
        page.getByText(`Đã tạo tài khoản mẫu bằng ${provider}.`),
      ).toHaveCount(0);
    });
  }
}

test("storefront logos load and link back home", async ({ page }) => {
  for (const area of ["banner", "contentinfo"] as const) {
    await page.goto("/products");
    const logo = page.getByRole(area).getByRole("link", {
      name: "VeloAxis — Trang chủ",
    });
    await expect(logo).toBeVisible();
    await logo.locator("img").evaluate((image: HTMLImageElement) => image.decode());
    await logo.click();
    await expect(page).toHaveURL("/");
  }
});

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
  await expect(page).toHaveURL(
    /\/products\/veloaxis-trail-x\?variant_id=veloaxis-trail-x-black-m$/,
  );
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

test("all R1 sale card links open the matching SKU and survive reload", async ({
  page,
}) => {
  for (const name of [
    "Xem ảnh và chi tiết VeloAxis R1",
    "VeloAxis R1",
    "Xem chi tiết",
  ]) {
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
    await expect(
      page.getByRole("button", { name: "Xanh", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("button", { name: "M", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("selected-price")).toContainText(
      "20.900.000",
    );
    await expect(page.locator(".detail-image img")).toHaveAttribute(
      "src",
      "/catalog/photos/r1-green.png",
    );
    await expect(page.getByRole("button", { name: "Mua ngay" })).toBeEnabled();
  }
  await page.reload();
  await expect(page.getByTestId("selected-price")).toContainText("20.900.000");
  await expect(page.getByRole("button", { name: "Mua ngay" })).toBeEnabled();
});

test("detail falls back for an unknown SKU and keeps a sold-out SKU disabled", async ({
  page,
}) => {
  await page.goto("/products/veloaxis-r1?variant_id=not-a-variant");
  const buy = page.getByRole("button", { name: "Mua ngay" });
  await expect(buy).toBeDisabled();
  await expect(page.getByTestId("selected-price")).toContainText("18.900.000");
  await expect(
    page.getByRole("button", { name: "Xanh", exact: true }),
  ).toHaveAttribute("aria-pressed", "false");

  await page.goto("/products/veloaxis-r1?variant_id=r1-black-l");
  await expect(
    page.getByRole("button", { name: "L", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".detail-price-row .stock")).toBeVisible();
  await expect(buy).toBeDisabled();
});

for (const width of [320, 390, 768, 1440]) {
  test(`storefront stays usable at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const header = page.getByRole("banner");
    const search = header.getByRole("searchbox", { name: "Tìm kiếm sản phẩm" });
    await expect(search).toBeVisible();
    await expect(
      header.getByRole("link", { name: "Trang chủ", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page.getByText("Bản xem trước dùng dữ liệu mẫu", { exact: true }),
    ).toHaveCount(1);
    const images = page.locator(".home-category img");
    await expect(images).toHaveCount(5);
    await expect
      .poll(() =>
        images.evaluateAll((nodes) =>
          nodes.every((node) => (node as HTMLImageElement).naturalWidth > 0),
        ),
      )
      .toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await search.fill("Trail X");
    await search.press("Enter");
    await expect(page).toHaveURL(/\/products\?q=Trail\+X$/);
    await expect(
      page.getByRole("heading", { name: "1 sản phẩm" }),
    ).toBeVisible();

    await header.getByRole("link", { name: "Tài khoản", exact: true }).click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      header.getByRole("link", { name: "Tài khoản", exact: true }),
    ).toHaveAttribute("aria-current", "location");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
    await page.getByRole("link", { name: "Đăng ký", exact: true }).click();
    await expect(
      page.getByLabel("Mật khẩu", { exact: true }),
    ).toHaveAccessibleDescription("Ít nhất 8 ký tự.");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);

    await page.getByRole("link", { name: "Đăng nhập", exact: true }).click();
    await page.getByRole("button", { name: "Tiếp tục với Google" }).click();
    await expect(
      page.getByLabel("Email", { exact: true }),
    ).toHaveAccessibleDescription("Email đã được xác minh.");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  });
}

test("home hides empty collections and shows a retry when the catalog fails", async ({
  page,
}) => {
  const fixtures = "**/features/catalog/fixtures/products.ts*";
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
  await page.reload({ waitUntil: "domcontentloaded" });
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
  const submitRegistration = page.getByRole("button", {
    name: "Đăng ký",
    exact: true,
  });
  await submitRegistration.click();
  await expect(page.getByLabel("Tên đăng nhập")).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(4);
  await page.getByLabel("Tên đăng nhập").fill("velotest");
  await expect(page.getByLabel("Tên đăng nhập")).not.toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(
    page.getByText("Nhập tên đăng nhập.", { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(3);
  await page.getByLabel("Email").fill("velo@example.com");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("Test1234!");
  await page
    .getByRole("button", { name: "Hiện mật khẩu", exact: true })
    .click();
  await expect(page.getByLabel("Mật khẩu", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByLabel("Nhập lại mật khẩu").fill("Mismatch1234!");
  await submitRegistration.click();
  await expect(page.getByRole("alert")).toContainText("Nhập lại cùng mật khẩu");
  await page.getByLabel("Nhập lại mật khẩu").fill("Test1234!");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await submitRegistration.click();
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
  await page
    .getByRole("button", { name: "Tiếp tục với Google", exact: true })
    .click();
  await expect(page.getByLabel("Họ và tên")).toHaveValue("Lê Minh");
  await expect(page.getByText("Email đã được xác minh.")).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await page
    .getByRole("button", { name: "Tiếp tục với Facebook", exact: true })
    .click();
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
  await page
    .getByRole("button", { name: "Tiếp tục với Facebook", exact: true })
    .click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue("");
  await expect(avatarImage).toHaveCount(0);
});
