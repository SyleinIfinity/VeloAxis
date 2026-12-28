import { expect, test } from "@playwright/test";

test("Task 05 wallet sends status and page to API and retains whole-wallet counts", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/v1/me") return route.fulfill({ json: {
      id: "task05-customer", role: "CUSTOMER", username: "task05", full_name: "Khách mẫu",
      email: "task05@example.test", email_verified: true,
    } });
    if (url.pathname === "/api/v1/me/vouchers") {
      calls.push(url.search);
      const status = url.searchParams.get("status") ?? "AVAILABLE";
      const current = Number(url.searchParams.get("page") ?? 1);
      const total = status === "AVAILABLE" ? 21 : status === "EXPIRED" ? 1 : 0;
      const count = Math.min(20, Math.max(0, total - (current - 1) * 20));
      return route.fulfill({ json: {
        items: Array.from({ length: count }, (_, i) => ({
          id: `${status}-${current}-${i}`, voucher_code: `VX-${current}-${i}`,
          release_id: "task05-release", title: `${status} trang ${current} số ${i + 1}`,
          channel: "TARGETED", status, starts_at: "2026-01-01T00:00:00Z",
          expires_at: "2031-01-01T00:00:00Z", order_id: null,
          rule: { discount_type: "FIXED", discount_value: 10000, min_spend_amount: 0, max_discount_amount: null },
          scope: { scope_type: "ALL", scope_ids: [], items: [] },
        })), total, page: current, page_size: 20,
        counts: { AVAILABLE: 21, HELD: 0, USED: 0, EXPIRED: 1 },
      } });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto("http://127.0.0.1:5273/account/vouchers");
  await expect(page.getByRole("heading", { name: "Ví voucher", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Dùng được (21)" })).toBeVisible();
  await page.getByRole("button", { name: "Trang sau" }).click();
  await expect(page.getByRole("heading", { name: "AVAILABLE trang 2 số 1", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Trang sau" })).toBeDisabled();
  await page.getByRole("button", { name: "Hết hạn (1)" }).click();
  await expect(page.getByRole("heading", { name: "EXPIRED trang 1 số 1", exact: true })).toBeVisible();
  expect(calls.some((q) => q.includes("status=AVAILABLE") && q.includes("page=2"))).toBeTruthy();
  expect(calls.some((q) => q.includes("status=EXPIRED") && q.includes("page=1"))).toBeTruthy();
});
