import { expect, test } from "@playwright/test";
import { shop, mockShop } from "../fixtures/shopApi";
const office = "http://127.0.0.1:5280";
test("customer, staff and supervisor share one conversation without sharing AI history", async ({
  page,
  context,
}) => {
  const state = await mockShop(page);
  const thread = {
    id: "case",
    conversation_code: "TV-000001",
    status: "WAITING",
    staff_name: null as string | null,
    version: 1,
    unread: 0,
  };
  const messages: { id: number; content: string; sender_type: string }[] = [];
  let started = false;
  let replayed = 0;
  state.intercept = (method, path, body) => {
    if (path === "/chat")
      return {
        json: {
          session_id: "secret",
          reply: "Mẫu xe",
          products: [
            {
              variant_id: "variant-l",
              slug: "bike",
              name: "Bike L",
              list_price: 10000000,
              in_stock: true,
              release_id: "promo",
            },
          ],
        },
      };
    if (path === "/support/conversations" && method === "POST") {
      expect(body).toEqual({ chat_session_id: "secret" });
      started = true;
      return { json: thread };
    }
    if (path === "/support/conversations")
      return { json: started ? [thread] : [] };
    if (path.endsWith("/messages")) {
      // Simulate an overlapping page when reconnecting.
      if (messages.length) replayed++;
      return { json: messages };
    }
    if (path.endsWith("/read")) return { status: 204 };
  };
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(shop + "/account/address");
  await page.getByRole("button", { name: /Chat với/ }).click();
  await page.getByLabel("Câu hỏi cho AI").fill("Xe đạp");
  await page.getByLabel("Câu hỏi cho AI").press("Enter");
  await expect(page.getByRole("link", { name: /Bike L/ })).toHaveAttribute(
    "href",
    "/products/bike?variant_id=variant-l",
  );
  await expect(page.getByText("Nhận ưu đãi")).toHaveAttribute(
    "href",
    "/promotions?focus=promo",
  );
  await page.getByText("Gặp nhân viên").click();
  await page.getByText("Yêu cầu tư vấn", { exact: true }).click();
  await expect(page.getByText(/Đang chờ nhân viên/)).toBeVisible();
  for (const role of ["STAFF", "ADMIN"]) {
    const desk = await context.newPage();
    await desk.route("**/api/v1/**", (route) => {
      const req = route.request();
      const url = new URL(req.url());
      const path = url.pathname;
      if (path.endsWith("/internal/me"))
        return route.fulfill({
          json: { role, employee_code: role, username: role },
        });
      if (path.endsWith("/conversations"))
        return route.fulfill({ json: [thread] });
      if (path.endsWith("/accept")) {
        thread.staff_name = "An";
        thread.status = "ACTIVE";
        thread.version++;
        return route.fulfill({ json: thread });
      }
      if (path.endsWith("/messages")) {
        if (req.method() === "POST") {
          messages.push({
            id: 1,
            content: req.postDataJSON().content,
            sender_type: "STAFF",
          });
          return route.fulfill({ json: messages[0] });
        }
        return route.fulfill({
          json: messages.filter(
            (m) => m.id > Number(url.searchParams.get("after")),
          ),
        });
      }
      if (path.endsWith("/read")) {
        expect(role).toBe("STAFF");
        return route.fulfill({ status: 204 });
      }
      return route.fulfill({ json: { items: [] } });
    });
    await desk.goto(office + (role === "ADMIN" ? "/admin/support" : "/staff"));
    if (role === "STAFF")
      await desk.getByRole("button", { name: "Tư vấn trực tiếp" }).click();
    await desk.getByRole("button", { name: /TV-000001/ }).click();
    if (role === "STAFF") {
      await desk.getByLabel("Tin nhắn tư vấn").fill("Xin chào bạn");
      await desk.getByLabel("Tin nhắn tư vấn").press("Enter");
    } else await expect(desk.getByLabel("Tin nhắn tư vấn")).toHaveCount(0);
    await expect(desk.getByText(/Xin chào bạn/)).toBeVisible();
  }
  await expect(page.getByText(/Xin chào bạn/)).toBeVisible();
  await expect.poll(() => replayed).toBeGreaterThanOrEqual(2);
  await expect(page.getByText(/Xin chào bạn/)).toHaveCount(1);
});
