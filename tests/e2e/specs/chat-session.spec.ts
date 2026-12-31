import { expect, test } from "@playwright/test";
import { customer, mockShop } from "../fixtures/shopApi";

for (const next of ["B", "A", "reset"]) {
  test("chat isolates late requests on " + next, async ({ page }) => {
    const shop = await mockShop(page, "A");
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    shop.intercept = async (method, path, body) => {
      if (path === "/auth/login") {
        shop.user = customer(next);
        return { json: shop.user };
      }
      if (method === "DELETE") return { status: 204 };
      if (path !== "/chat") return;
      if (body?.message === "slow") {
        await pending;
        if (next === "A") return { status: 503, json: {} };
      }
      return {
        json: {
          session_id: body?.message === "new" ? "fresh" : "old",
          reply: "reply " + body?.message,
          products:
            body?.message === "new"
              ? []
              : [
                  {
                    slug: "bike",
                    name: "Private bike",
                    list_price: 1000,
                    in_stock: true,
                  },
                ],
        },
      };
    };
    await page.goto("/account/address");
    const open = page.getByRole("button", { name: /Chat với VeloAxis/ });
    const input = page.getByPlaceholder(/Hỏi về xe/);
    const send = async (text: string) => {
      await input.fill(text);
      await input.press("Enter");
    };
    await open.click();
    await send("secret");
    await expect(page.getByText("reply secret")).toBeVisible();
    await input.fill("draft");
    await page.getByLabel("Thu gọn chatbot").click();
    await page.locator('a[href="/products?kind=BIKE"]').first().click();
    await page.goBack();
    await open.click();
    await expect(input).toHaveValue("draft");
    await send("slow");
    await expect.poll(() => shop.called("POST", "/chat").length).toBe(2);
    expect(shop.called("POST", "/chat")[1].body?.session_id).toBe("old");
    if (next === "reset") {
      await page.getByRole("button", { name: "Bắt đầu lại" }).click();
    } else {
      await page.getByLabel("Thu gọn chatbot").click();
      await page.locator(".account-menu").getByText("Đăng xuất").click();
      await page.locator('[name="username"]').fill(next);
      await page.locator('[name="password"]').fill("password123");
      await page.locator(".auth-card button.primary").click();
      await expect(page).toHaveURL(/\/account(\/address)?$/);
      await open.click();
    }
    await expect(page.getByText("reply secret")).toHaveCount(0);
    await expect(input).toHaveValue("");
    await send("new");
    await expect(page.getByText("reply new")).toBeVisible();
    expect(shop.called("POST", "/chat")[2].body?.session_id).toBeNull();
    release();
    await send("again");
    await expect(page.getByText("reply again")).toBeVisible();
    expect(shop.called("POST", "/chat")[3].body?.session_id).toBe("fresh");
    await expect(page.getByText(/reply slow|Chưa kết nối/)).toHaveCount(0);
    await expect(page.getByText("Private bike")).toHaveCount(1);
  });
}
