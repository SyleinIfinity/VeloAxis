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

test("guest retry keeps the initial request key and one visible question", async ({
  page,
}) => {
  const state = await mockShop(page, null);
  let sent = 0;
  state.intercept = (_, path) => {
    if (path === "/chat/guest") return { status: 204 };
    if (path === "/chat")
      return ++sent === 1
        ? { abort: true }
        : { json: { session_id: "guest", reply: "Đã tìm thấy", products: [] } };
  };
  await page.goto("/products");
  await page.locator(".chat-trigger").click();
  const input = page.getByLabel("Câu hỏi cho AI");
  await input.fill("Tìm xe mới");
  await input.press("Enter");
  await page.locator(".vx-chat").getByText("Thử lại").click();
  await expect(page.getByText("Đã tìm thấy")).toBeVisible();
  await expect(page.getByText("Tìm xe mới", { exact: true })).toHaveCount(1);
  const requests = state.called("POST", "/chat");
  expect(requests).toHaveLength(2);
  expect(requests[0].body?.request_id).toBeTruthy();
  expect(requests[1].body).toEqual(requests[0].body);
});

test("support rejection revalidates the owner and clears the AI draft", async ({
  page,
}) => {
  const state = await mockShop(page);
  state.intercept = (_, path) => {
    if (path === "/support/conversations") {
      state.user = null;
      return { status: 401, json: {} };
    }
  };
  await page.goto("/products");
  await page.locator(".chat-trigger").click();
  const input = page.getByLabel("Câu hỏi cho AI");
  await input.fill("Bản nháp riêng");
  await page.getByText("Gặp nhân viên").click();
  await expect(page.locator(".chat-trigger")).toBeVisible();
  await page.locator(".chat-trigger").click();
  await expect(input).toHaveValue("");
});

for (const next of ["A", "B", "logout", "offline"]) {
  test(
    "chat waits for tab owner verification before resuming " + next,
    async ({ page }) => {
      const shop = await mockShop(page, "A");
      let verify = false;
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      shop.intercept = async (_, path, body) => {
        if (path === "/me" && verify) {
          await gate;
          if (next === "offline") return { status: 503, json: {} };
        }
        if (path === "/chat")
          return {
            json: {
              session_id: "session-" + shop.user?.id,
              reply: "reply " + body?.message,
              products: [],
            },
          };
      };
      await page.goto("/account/address");
      const trigger = page.locator(".chat-trigger");
      const input = page.getByLabel("Câu hỏi cho AI");
      await trigger.click();
      await input.fill("secret");
      await input.press("Enter");
      const answer = page.getByText("reply secret");
      await expect(answer).toBeVisible();
      await input.fill("draft A");
      verify = true;
      shop.user = next === "logout" ? null : customer(next === "B" ? "B" : "A");
      await page.evaluate(() =>
        window.dispatchEvent(new Event("visibilitychange")),
      );
      await expect.poll(() => shop.called("GET", "/me").length).toBe(2);
      try {
        await expect(answer).toBeHidden();
        await expect(input).toBeHidden();
        await page.keyboard.press("Enter");
        await page
          .locator(".chat-ai form")
          .evaluate((form: HTMLFormElement) => form.requestSubmit());
        expect(shop.called("POST", "/chat")).toHaveLength(1);
      } finally {
        release();
      }
      if (next === "logout") {
        await expect(page).toHaveURL(/\/login/);
        await expect(answer).toHaveCount(0);
        return;
      }
      if (next === "offline") {
        await expect(page.getByText(/Chưa xác minh được phiên/)).toBeVisible();
        await expect(answer).toBeHidden();
        verify = false;
        await page.getByText("Thử lại", { exact: true }).click();
      }
      if (next === "B") {
        await trigger.click();
        await expect(answer).toHaveCount(0);
        await expect(input).toHaveValue("");
        await input.fill("hello B");
      } else {
        await expect(answer).toBeVisible();
        await expect(input).toHaveValue("draft A");
      }
      await input.press("Enter");
      await expect.poll(() => shop.called("POST", "/chat").length).toBe(2);
      expect(shop.called("POST", "/chat")[1].body?.session_id).toBe(
        next === "B" ? null : "session-A",
      );
    },
  );
}

test("support polling and sends pause until the same owner returns", async ({
  page,
}) => {
  await page.clock.install();
  const shop = await mockShop(page, "A");
  const channel = "/support/conversations";
  const thread = {
    id: "thread-a",
    conversation_code: "TV-01",
    status: "ACTIVE",
    staff_name: "An",
    unread: 0,
    version: 1,
  };
  let verify = false;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  shop.intercept = async (method, path) => {
    if (path === "/me" && verify) await gate;
    if (path === channel) return { json: [thread] };
    if (path.endsWith("/read")) return { status: 204 };
    if (path.endsWith("/messages") && method === "GET")
      return {
        json: [{ id: 1, sender_type: "STAFF", content: "Chào riêng A" }],
      };
  };
  await page.goto("/account/address");
  await page.locator(".chat-trigger").click();
  await page.getByText("Gặp nhân viên").click();
  await page.getByRole("button", { name: /TV-01/ }).click();
  const input = page.getByLabel("Tin nhắn tư vấn");
  await expect(page.getByText(/Chào riêng A/)).toBeVisible();
  await input.fill("draft support");
  await expect
    .poll(() => shop.called("PATCH", channel + "/thread-a/read").length)
    .toBe(1);
  const calls = () =>
    shop.calls.filter((call) => call.path.startsWith(channel)).length;
  const before = calls();
  verify = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  try {
    await expect.poll(() => shop.called("GET", "/me").length).toBe(2);
    await expect(input).toBeHidden();
    await expect(page.getByText(/Chào riêng A/)).toBeHidden();
    await page
      .locator(".support-thread form")
      .evaluate((form: HTMLFormElement) => form.requestSubmit());
    await page.clock.fastForward(6000);
    expect(calls()).toBe(before);
  } finally {
    release();
  }
  await expect(input).toBeVisible();
  await expect(input).toHaveValue("draft support");
  await expect.poll(calls).toBeGreaterThan(before);
});
