import { expect, test } from "@playwright/test";

test("the web application and API respond through the same origin", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Bứt phá\s*mọi cung đường/i }),
  ).toBeVisible();
  const response = await request.get("/api/v1/health/live");
  expect(response.ok()).toBe(true);
  expect(await response.json()).toEqual({ status: "ok" });
});
