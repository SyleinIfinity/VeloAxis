import { expect, test } from "@playwright/test";
import { mockShop, shop, customer } from "../fixtures/shopApi";
test("temporary account failure preserves the wallet URL until retry", async ({
  page,
}) => {
  const state = await mockShop(page);
  state.intercept = (_, path) =>
    path === "/me" ? { status: 503, json: {} } : undefined;
  await page.goto(shop + "/account/vouchers");
  await expect(page.getByText(/Chưa xác minh được phiên/)).toBeVisible();
  await expect(page).toHaveURL(shop + "/account/vouchers");
  expect(state.called("GET", "/me/vouchers")).toHaveLength(0);
  state.intercept = () => undefined;
  await page.getByText("Thử lại", { exact: true }).click();
  await expect.poll(() => state.called("GET", "/me/vouchers").length).toBeGreaterThan(0);
  state.user = customer("B");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(page.locator(".header-account")).toHaveAccessibleName(/Khách B/);
});
