import { expect, test } from "@playwright/test";
import { mockAccount, user } from "../fixtures/accountApi";
test("SKU selection updates price/image and gates checkout", async ({
  page,
}) => {
  await mockAccount(page, {
    authenticated: false,
    profile: { ...user, email_verified: true },
  });
  await page.goto("/products/veloaxis-r1");
  const buy = page.getByRole("button", { name: "Mua ngay" });
  await expect(buy).toBeDisabled();
  await page.getByRole("button", { name: "Đen", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "L", exact: true }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "S", exact: true }).click();
  await expect(buy).toBeEnabled();
  await expect(page.getByTestId("selected-price")).toContainText("18.900.000");
  await page.getByRole("button", { name: "Xanh", exact: true }).click();
  await expect(page.getByTestId("selected-price")).toContainText("20.900.000");
  await expect(page.locator(".detail-image img")).toHaveAttribute(
    "src",
    "/catalog/photos/r1-green.png",
  );
  await page
    .getByRole("spinbutton", { name: "Số lượng", exact: true })
    .fill("0");
  await expect(buy).toBeDisabled();
  await page
    .getByRole("spinbutton", { name: "Số lượng", exact: true })
    .fill("1.5");
  await expect(buy).toBeDisabled();
  await page
    .getByRole("spinbutton", { name: "Số lượng", exact: true })
    .fill("2");
  await buy.click();
  await expect(page).toHaveURL(/\/login$/);
  expect(await page.evaluate(() => history.state?.usr?.from)).toBe(
    "/checkout?variant_id=r1-green-m&quantity=2",
  );
  await page.getByLabel("Tên đăng nhập").fill("demo");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("VeloAxis123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/checkout\?variant_id=r1-green-m&quantity=2$/);
  const summary = page.getByRole("region", { name: "Đơn hàng của bạn" });
  await expect(summary).toContainText("SKU: r1-green-m");
  await expect(summary).toContainText("Số lượng: 2");
  await expect(summary).toContainText("41.800.000");
});
test("single SKU accessory, sold out, 404 and gallery", async ({ page }) => {
  await page.goto("/products/binh-nuoc-flow");
  await expect(page.getByRole("button", { name: "Mua ngay" })).toBeEnabled();
  await expect(page.getByText("Kích thước khung")).toHaveCount(0);
  await page.goto("/products/veloaxis-summit");
  await expect(page.getByRole("button", { name: "Mua ngay" })).toBeDisabled();
  await expect(page.locator(".detail-price-row .stock")).toBeVisible();
  await page.goto("/products/veloaxis-r1?variant_id=r1-black-m");
  await page.getByRole("button", { name: "Xem ảnh 2" }).click();
  await expect(page.locator(".detail-image img")).toHaveAttribute(
    "src",
    "/catalog/photos/r1-closeup.png",
  );
  await page.goto("/products/not-a-product");
  await expect(
    page.getByRole("heading", { name: "Không tìm thấy trang" }),
  ).toBeVisible();
});
test("detail preserves catalog filters and mobile layout", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/products?kind=ACCESSORY");
  await page
    .getByRole("link", { name: "Mũ bảo hiểm Aero", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Mũ bảo hiểm Aero" }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("navigation", { name: "Đường dẫn" })
    .getByRole("link", { name: "Sản phẩm" })
    .click();
  await expect(page).toHaveURL(/kind=ACCESSORY/);
});
