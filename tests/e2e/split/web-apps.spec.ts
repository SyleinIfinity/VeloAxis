import { expect, test } from "@playwright/test";

const shop = "http://127.0.0.1:5273";
const office = "http://127.0.0.1:5280";

test("Storefront never boots an internal session or mounts the office router", async ({ page }) => {
  const calls: string[] = [];
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    if (path === "/api/v1/me") return route.fulfill({ status: 401 });
    if (path === "/api/v1/auth/providers") return route.fulfill({ json: { google: true } });
    return route.fulfill({ json: [] });
  });
  await page.goto(shop + "/login");
  await expect(page.getByRole("button", { name: /Google/ })).toBeVisible();
  await expect(page.locator('a[href^="/internal"], a[href^="/admin"], a[href^="/staff"]')).toHaveCount(0);
  for (const path of ["/admin", "/staff", "/internal/login"]) {
    await page.goto(shop + path);
    await expect(page.getByRole("heading", { name: "Không tìm thấy trang" })).toBeVisible();
  }
  expect(calls).toContain("/api/v1/me");
  expect(calls.filter((p) => /^\/api\/v1\/(internal|staff|operations|admin)\b/.test(p))).toEqual([]);
});

test("Staff signs in separately and cannot open the admin dashboard", async ({ page }) => {
  const calls: string[] = [];
  let active = false;
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    calls.push(path);
    if (path === "/api/v1/internal/auth/login") active = true;
    if (path === "/api/v1/internal/me" || path === "/api/v1/internal/auth/login") {
      if (!active) return route.fulfill({ status: 401 });
      return route.fulfill({ json: { role: "STAFF", username: "staff", employee_code: "NV-000001" } });
    }
    return route.fulfill({ json: path.endsWith("/inventory") ? [] : { items: [] } });
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(office + "/admin");
  await expect(page).toHaveURL(office + "/login");
  await expect(page.locator('a[href="/register"]')).toHaveCount(0);
  await page.locator('[name="username"]').fill("staff");
  await page.locator('[name="password"]').fill("fixture-only");
  await page.getByRole("button", { name: "Đăng nhập nội bộ" }).click();
  await expect(page).toHaveURL(office + "/staff");
  await expect(page.getByRole("heading", { name: "Không gian vận hành" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.goto(office + "/admin");
  await expect(page.getByText("Bạn chưa được cấp quyền quản trị")).toBeVisible();
  expect(calls).toContain("/api/v1/internal/me");
  expect(calls.filter((p) => !/^\/api\/v1\/(internal|staff|operations)\//.test(p))).toEqual([]);
});

test("Invitation and reset links open on Backoffice and strip their tokens", async ({ page }) => {
  await page.route("**/api/v1/internal/me", (route) => route.fulfill({ status: 401 }));
  for (const [path, dest] of [
    ["/staff/activate", "/staff/activate"],
    ["/reset-password", "/reset-password"],
    ["/internal/reset-password", "/reset-password"],
  ]) {
    await page.goto(office + path + "?token=only-for-this-test");
    await expect(page.locator("form")).toBeVisible();
    await expect(page).toHaveURL(office + dest);
  }
});

test("Vite blocks the other application's endpoints and service callbacks", async ({ request }) => {
  for (const [base, paths] of [
    [shop, ["/api/v1/internal/me", "/api/v1/staff/orders", "/api/v1/admin/products", "/api/v1/operations/voucher-releases", "/api/v1/auth/staff/activate"]],
    [office, ["/api/v1/me", "/api/v1/auth/login", "/api/v1/checkout/quote", "/api/v1/orders"]],
  ] as const) {
    for (const path of [...paths, "/internal/v1/payment-events"]) {
      const response = await request.get(base + path);
      expect(response.status(), path).toBe(404);
    }
  }
});
