import { expect, test } from "@playwright/test";
import { makeOrder, mockAccount } from "../fixtures/accountApi";

// Đường trả về từ Stripe (nhiệm vụ 04).
const id = makeOrder(1).id;

for (const payment of ["success", "cancelled"])
  test(`payment=${payment} kèm mã đơn hợp lệ mở đúng trang kết quả`, async ({ page }) => {
    await mockAccount(page);
    await page.goto(`/account/orders?payment=${payment}&order_id=${id}`);
    await expect(page).toHaveURL(`/checkout/result/${id}`);
  });

for (const query of [
  "payment=success&session_id=cs_test_123",
  "payment=cancel",
  "payment=success&order_id=%7BORDER_ID%7D",
  "payment=success&order_id=khong-phai-ma",
])
  test(`thiếu mã đơn (${query}) thì ở lại danh sách, không đoán đơn`, async ({ page }) => {
    await mockAccount(page);
    await page.goto(`/account/orders?${query}`);
    await expect(page.getByRole("heading", { name: "Đơn hàng của tôi" })).toBeVisible();
    await expect(page.getByText("Chưa xác định được đơn từ trang thanh toán")).toBeVisible();
    await expect(page).toHaveURL(/\/account\/orders\?/);
  });
