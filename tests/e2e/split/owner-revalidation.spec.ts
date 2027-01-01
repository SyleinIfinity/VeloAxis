import { expect, test } from "@playwright/test";
import { customer, mockShop, shop } from "../fixtures/shopApi";

test("restoring a page replaces a pending initial /me and ignores its late response", async ({
  page,
}) => {
  const state = await mockShop(page, "A");
  let release!: () => void;
  const first = new Promise<void>((resolve) => {
    release = resolve;
  });
  state.intercept = async (method, path) => {
    if (method === "GET" && path === "/me" && state.user?.id === "A") {
      await first;
      return { json: customer("A") };
    }
  };
  await page.goto(shop + "/account/address");
  const trigger = page.locator(".chat-trigger");
  const owner = page.locator(".header-account");
  try {
    await expect
      .poll(() => state.called("GET", "/me").length)
      .toBeGreaterThan(0);
    await expect(trigger).toBeHidden();
    state.user = customer("B");
    await page.evaluate(() =>
      window.dispatchEvent(
        new PageTransitionEvent("pageshow", { persisted: true }),
      ),
    );
    await expect(owner).toHaveAttribute("aria-label", "Khách B");
    await trigger.click();
    await page.getByLabel("Câu hỏi cho AI").fill("Bản nháp của B");
    const late = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/v1/me",
    );
    release();
    await late;
    await expect(page.getByLabel("Câu hỏi cho AI")).toHaveValue(
      "Bản nháp của B",
    );
    await expect(owner).toHaveAttribute("aria-label", "Khách B");
  } finally {
    release();
  }
});

for (const next of ["A", "B"]) {
  test(
    "leaving checkout keeps chat gated until /me confirms " + next,
    async ({ page }) => {
      const state = await mockShop(page, "A");
      state.carts.A = {
        version: 1,
        items: [{ variant_id: "sku-1", quantity: 1, selected: true }],
      };
      let checking = false;
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      state.intercept = async (_, path) => {
        if (path === "/me" && checking) await pending;
        if (path === "/chat")
          return {
            json: {
              session_id: "session-" + state.user?.id,
              reply: "Trả lời " + state.user?.id,
              products: [],
            },
          };
      };
      await page.goto(shop + "/account/address");
      const trigger = page.locator(".chat-trigger");
      const input = page.getByLabel("Câu hỏi cho AI");
      const answer = page.getByText("Trả lời A", { exact: true });
      await trigger.click();
      await input.fill("Tìm xe");
      await input.press("Enter");
      await expect(answer).toBeVisible();
      await input.fill("Bản nháp A");
      await page.getByLabel("Thu gọn chatbot").click();
      await page.getByRole("button", { name: /Giỏ hàng, 1 sản phẩm/ }).click();
      await page.getByRole("link", { name: /Tiến hành đặt hàng/ }).click();
      await expect(page).toHaveURL(/\/checkout$/);
      await expect
        .poll(() => state.called("POST", "/checkout/quote").length)
        .toBeGreaterThan(0);

      const before = state.called("GET", "/me").length;
      checking = true;
      state.user = customer(next);
      try {
        await page.evaluate(() =>
          document.dispatchEvent(
            new Event("visibilitychange", { bubbles: true }),
          ),
        );
        await expect
          .poll(() => state.called("GET", "/me").length)
          .toBe(before + 1);
        await page.goBack();
        await expect(page).toHaveURL(/account\/address/);
        await expect(trigger).toBeHidden();
        await expect(answer).toBeHidden();
        await expect(input).toBeHidden();
        expect(state.called("POST", "/chat")).toHaveLength(1);
      } finally {
        release();
      }
      await trigger.click();
      if (next === "A") {
        await expect(answer).toBeVisible();
        await expect(input).toHaveValue("Bản nháp A");
      } else {
        await expect(answer).toHaveCount(0);
        await expect(input).toHaveValue("");
        await input.fill("Tin đầu của B");
      }
      await input.press("Enter");
      await expect.poll(() => state.called("POST", "/chat").length).toBe(2);
      expect(state.called("POST", "/chat")[1].body?.session_id).toBe(
        next === "A" ? "session-A" : null,
      );
    },
  );
}

test("EMAIL_READ_ONLY refreshes the saved email and preserves profile edits", async ({
  page,
}) => {
  const state = await mockShop(page, "A");
  let added = false;
  state.intercept = (method, path) => {
    if (path !== "/me") return;
    if (method === "GET" && !added)
      return { json: { ...state.user, email: null, email_verified: false } };
    if (method === "PATCH") {
      added = true;
      return {
        status: 409,
        json: { code: "EMAIL_READ_ONLY", message: "Email đã được lưu" },
      };
    }
  };
  await page.goto(shop + "/account");
  const profile = page.locator("#profile");
  await profile.getByRole("button", { name: /Chỉnh sửa/ }).click();
  const name = profile.locator("[name=full_name]");
  await name.fill("Tên đang sửa");
  await profile.locator("[name=email]").fill("other@example.test");
  await profile.getByRole("button", { name: "Bổ sung email" }).click();
  await expect(
    profile.getByText("A@example.test", { exact: true }),
  ).toBeVisible();
  await expect(profile.locator("[name=email]")).toHaveCount(0);
  await expect(name).toHaveValue("Tên đang sửa");
  expect(state.called("PATCH", "/me").map((c) => c.body)).toEqual([
    { email: "other@example.test" },
  ]);
});

test("support draft survives a failed verification only for its owner", async ({
  page,
}) => {
  const state = await mockShop(page, "A");
  let offline = false;
  const support = "/support/conversations";
  const thread = {
    id: "case-A",
    conversation_code: "TV-000123",
    status: "ACTIVE",
    staff_name: "An",
    version: 2,
    unread: 0,
  };
  state.intercept = (_, path) => {
    if (path === "/me" && offline) return { status: 503, json: {} };
    if (path === support)
      return { json: state.user?.id === "A" ? [thread] : [] };
    if (path.endsWith("/messages")) return { json: [] };
  };
  await page.goto(shop + "/account/address");
  await page.locator(".chat-trigger").click();
  await page.getByText("Gặp nhân viên").click();
  await page.getByRole("button", { name: /TV-000123/ }).click();
  const input = page.getByLabel("Tin nhắn tư vấn");
  await input.fill("Nội dung của A");
  offline = true;
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await expect(page.getByText(/Chưa xác minh được phiên/)).toBeVisible();
  await expect(input).toBeHidden();
  offline = false;
  await page.getByText("Thử lại", { exact: true }).click();
  await expect(input).toBeVisible();
  await expect(input).toHaveValue("Nội dung của A");
  state.user = customer("B");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  await page.locator(".chat-trigger").click();
  await page.getByText("Gặp nhân viên").click();
  await expect(page.getByText("Yêu cầu tư vấn", { exact: true })).toBeVisible();
  await expect(page.getByText(/TV-000123/)).toHaveCount(0);
  await expect(input).toHaveCount(0);
});

test("late profile save cannot cancel tab owner verification", async ({
  page,
}) => {
  const state = await mockShop(page, "A");
  let checking = false;
  let finishSave!: () => void;
  let confirm!: () => void;
  const saving = new Promise<void>((resolve) => {
    finishSave = resolve;
  });
  const verifying = new Promise<void>((resolve) => {
    confirm = resolve;
  });
  state.intercept = async (method, path) => {
    if (path === "/me" && method === "PATCH") {
      await saving;
      return { json: { ...customer("A"), full_name: "Lưu tên A" } };
    }
    if (path === "/me" && checking) await verifying;
  };
  await page.goto(shop + "/account");
  const trigger = page.locator(".chat-trigger");
  await trigger.click();
  await page.getByLabel("Câu hỏi cho AI").fill("Bản nháp của A");
  await page.getByLabel("Thu gọn chatbot").click();
  const profile = page.locator("#profile");
  await profile.getByRole("button", { name: /Chỉnh sửa/ }).click();
  await profile.locator('[name="full_name"]').fill("Lưu tên A");
  await profile.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect.poll(() => state.called("PATCH", "/me").length).toBe(1);
  const before = state.called("GET", "/me").length;
  checking = true;
  state.user = customer("B");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("visibilitychange")),
  );
  try {
    await expect
      .poll(() => state.called("GET", "/me").length)
      .toBeGreaterThan(before);
    await expect(trigger).toBeHidden();
    finishSave();
    await expect(
      profile.getByText("Đã lưu thay đổi thông tin tài khoản."),
    ).toBeVisible();
    await expect(trigger).toBeHidden();
  } finally {
    finishSave();
    confirm();
  }
  await expect(
    profile.getByText("B@example.test", { exact: true }),
  ).toBeVisible();
  await trigger.click();
  await expect(page.getByLabel("Câu hỏi cho AI")).toHaveValue("");
});
