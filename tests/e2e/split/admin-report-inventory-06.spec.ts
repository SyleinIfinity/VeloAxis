import { expect, test } from "@playwright/test";

const office = "http://127.0.0.1:5280";
const stock = {
  variant_id: "v-1",
  sku: "SKU-TEST",
  product_id: "p-1",
  product_code: "SP-000001",
  product_name: "Xe kiểm thử",
  on_hand: 5,
  reserved: 2,
  available: 3,
  version: 7,
};

test("report low-stock link applies its filters once and inventory remains interactive", async ({ page }) => {
  const requests: URL[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error" && /maximum update depth/i.test(message.text()))
      errors.push(message.text());
  });
  await page.route("**/api/v1/**", async route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/internal/me")
      return route.fulfill({ json: {
        id: "admin-test", role: "ADMIN", status: "ACTIVE",
        username: "admin", employee_code: "QT-000001",
      } });
    if (url.pathname === "/api/v1/admin/reports/summary")
      return route.fulfill({ json: {
        as_of: "2026-12-30T00:00:00Z", timezone: "Asia/Ho_Chi_Minh",
        filters: { ...Object.fromEntries(url.searchParams), threshold: Number(url.searchParams.get("threshold")) },
        paid_revenue_vnd: 0, paid_orders: 0, subtotal_vnd: 0, discount_vnd: 0,
        shipping_vnd: 0, total_orders: 0, cancelled_orders: 0, cancellation_rate_pct: null,
        revenue_by_method: [], revenue_series: [], orders_by_status: {},
        top_products: [], issued_vouchers: 0, used_vouchers: 0, paid_voucher_discount_vnd: 0,
        voucher_performance: [], staff_performance: [],
        total_on_hand: 5, total_reserved: 2, low_stock_skus: 1, out_of_stock_skus: 0,
        low_stock_items: [stock],
      } });
    if (url.pathname === "/api/v1/staff/inventory") {
      requests.push(url);
      return route.fulfill({ json: [stock], headers: { "X-Total-Count": "1" } });
    }
    if (url.pathname === "/api/v1/admin/inventory/movements")
      return route.fulfill({ json: { items: [], total: 0, page: 1, page_size: 20 } });
    return route.fulfill({ status: 404, json: { message: "Not mocked" } });
  });

  await page.goto(office + "/admin/reports");
  await page.getByLabel("Ngưỡng tồn thấp").fill("5");
  await page.getByRole("button", { name: "Áp dụng bộ lọc" }).click();
  await expect(page.getByText(/Ngưỡng sắp hết: 5/)).toBeVisible();
  await page.getByRole("link", { name: "Mở danh sách tồn thấp" }).click();
  await expect(page).toHaveURL(office + "/admin/inventory?tab=stock");
  await expect(page.getByLabel("Trạng thái tồn")).toHaveValue("LOW_STOCK");
  await expect(page.getByLabel("Ngưỡng sắp hết")).toHaveValue("5");
  await expect.poll(() => requests.some(url =>
    url.searchParams.get("stock_status") === "LOW_STOCK" &&
    url.searchParams.get("threshold") === "5"
  )).toBeTruthy();

  await page.getByLabel("Trạng thái tồn").selectOption("IN_STOCK");
  await expect(page.getByLabel("Trạng thái tồn")).toHaveValue("IN_STOCK");
  await expect.poll(() => requests.some(url =>
    url.searchParams.get("stock_status") === "IN_STOCK"
  )).toBeTruthy();
  await page.getByRole("button", { name: "Biến động", exact: true }).click();
  await expect(page).toHaveURL(office + "/admin/inventory?tab=movements");

  await page.getByRole("link", { name: "Báo cáo", exact: true }).click();
  await page.getByRole("link", { name: "SKU-TEST", exact: true }).click();
  await expect(page).toHaveURL(office + "/admin/inventory?tab=stock");
  await expect(page.getByLabel("Tìm SKU, mã vạch hoặc tên")).toHaveValue("SKU-TEST");
  await expect(page.getByLabel("Trạng thái tồn")).toHaveValue("");
  await page.getByLabel("Tìm SKU, mã vạch hoặc tên").fill("Mũ");
  await expect(page.getByLabel("Tìm SKU, mã vạch hoặc tên")).toHaveValue("Mũ");
  expect(errors).toEqual([]);
});
