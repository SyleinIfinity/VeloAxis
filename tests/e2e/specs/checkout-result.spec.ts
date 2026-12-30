import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/checkoutAuth";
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

// Các ca sau chạy với kho đơn cục bộ và trang thanh toán mô phỏng, không phải Stripe Test.
async function placeStripeOrder(page: Page) {
  await page.goto("/checkout?variant_id=r1-green-m&quantity=1");
  await page.getByLabel("Tên đăng nhập").fill("demo");
  await page.getByLabel("Mật khẩu", { exact: true }).fill("VeloAxis123!");
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await page.getByLabel("Số điện thoại").fill("0901234567");
  await expect(page.getByTestId("delivery-address")).toContainText("1 Bạch Đằng");
  await page.getByRole("button", { name: "Xác nhận đặt hàng" }).click();
  await expect(page).toHaveURL(/mock-payment/);
}
const heading = (page: Page, name: string) => expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
const payAgain = (page: Page) => page.getByRole("button", { name: "Thanh toán lại" });

// Kết quả đến sau khi trình duyệt đã quay về: ghi thẳng vào kho đơn như webhook.
const webhook = (page: Page, status: string, payment: string) =>
  page.evaluate(
    ([status, payment]) => {
      const db = JSON.parse(sessionStorage.getItem("veloaxis.orders")!);
      Object.assign(db.orders.at(-1), {
        status,
        payment_status: payment,
        checkout_eligible: false,
        cancel_eligible: false,
      });
      sessionStorage.setItem("veloaxis.orders", JSON.stringify(db));
    },
    [status, payment],
  );

test("phản hồi muộn: đang xác nhận rồi tự chuyển sang thành công", async ({ page }) => {
  await page.clock.install();
  await placeStripeOrder(page);
  await page.getByRole("button", { name: "Đang xử lý" }).click();
  await heading(page, "Đang xác nhận thanh toán");
  await webhook(page, "CONFIRMED", "SUCCEEDED");
  await page.clock.runFor(3_100);
  await heading(page, "Thanh toán thành công");
  await expect(payAgain(page)).toHaveCount(0);
});

test("hết hạn: trang thanh toán báo hết hạn thì không trả tiếp", async ({ page }) => {
  await placeStripeOrder(page);
  await page.getByRole("button", { name: "Hết hạn" }).click();
  await heading(page, "Đơn đã hết hạn");
  await expect(payAgain(page)).toHaveCount(0);
});

test("hết hạn trong lúc đang xem thì bỏ nút thanh toán lại", async ({ page }) => {
  await page.clock.install();
  await placeStripeOrder(page);
  await page.getByRole("button", { name: "Thất bại" }).click();
  await expect(payAgain(page)).toBeVisible();
  await page.clock.fastForward("02:00:00");
  await expect(payAgain(page)).toHaveCount(0);
});

test("đối soát: nhắc không trả thêm, không có nút thanh toán hay hủy", async ({ page }) => {
  await placeStripeOrder(page);
  await page.getByRole("button", { name: "Cần đối soát" }).click();
  await heading(page, "Cần đối soát");
  await expect(page.getByText("Vui lòng không thanh toán lại.")).toBeVisible();
  await expect(page.getByRole("button", { name: /Thanh toán|Hủy đơn/ })).toHaveCount(0);
});
