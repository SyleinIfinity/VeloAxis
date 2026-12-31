import { expect, test } from "@playwright/test";
import { mockShop, shop } from "../fixtures/shopApi";

const office = "http://127.0.0.1:5280";

function thread(i: number, status = "WAITING") {
  return {
    id: "case-" + i,
    conversation_code: "TV-" + String(i).padStart(6, "0"),
    status,
    version: status === "WAITING" ? 1 : 2,
    staff_name: status === "ACTIVE" ? "An" : null,
    unread: i === 11 ? 3 : 0,
  };
}

function queue(
  items: ReturnType<typeof thread>[],
  query: URLSearchParams,
  size: number,
) {
  const page = Number(query.get("page"));
  expect(Number(query.get("page_size"))).toBe(size);
  expect(page).toBeGreaterThan(0);
  return {
    items: items.slice((page - 1) * size, page * size),
    page,
    page_size: size,
    total: items.length,
    unread_total: items.reduce((n, item) => n + item.unread, 0),
  };
}

for (const role of ["STAFF", "ADMIN"]) {
  test(
    role +
      " keeps the assigned conversation open after leaving the waiting filter",
    async ({ page }) => {
      let accepted = false;
      let reassigned = false;
      let offline = false;
      const requests: string[] = [];
      await page.clock.install();
      await page.route("**/api/v1/**", (route) => {
        const request = route.request();
        const url = new URL(request.url());
        const path = url.pathname;
        if (path.endsWith("/internal/me"))
          return route.fulfill({
            json: { role, employee_code: role, username: role },
          });
        if (path.endsWith("/admin/staff"))
          return route.fulfill({
            json: {
              items: [
                { id: "an", full_name: "An", employee_code: "NV-000001" },
              ],
            },
          });
        if (path.endsWith("/conversations")) {
          if (offline) return route.fulfill({ status: 503, json: {} });
          const active = url.searchParams.get("status") === "ACTIVE";
          const items = Array.from({ length: 10 }, (_, i) =>
            thread(i + 1, active ? "ACTIVE" : "WAITING"),
          );
          if (active === accepted && !reassigned)
            items.push(thread(11, active ? "ACTIVE" : "WAITING"));
          return route.fulfill({ json: queue(items, url.searchParams, 10) });
        }
        if (
          path.endsWith("/case-11/accept") ||
          path.endsWith("/case-11/assignment")
        ) {
          expect(request.postDataJSON()).toEqual(
            role === "ADMIN"
              ? { version: 1, staff_id: "an", reason: "Trực ca" }
              : { version: 1 },
          );
          accepted = true;
          return route.fulfill({ json: thread(11, "ACTIVE") });
        }
        if (path.endsWith("/case-11")) {
          requests.push(path);
          if (reassigned) return route.fulfill({ status: 404, json: {} });
          return route.fulfill({ json: thread(11, "ACTIVE") });
        }
        if (path.endsWith("/case-11/messages"))
          return route.fulfill({
            json: reassigned
              ? []
              : [{ id: 1, content: "Xin tư vấn", sender_type: "CUSTOMER" }],
          });
        if (path.endsWith("/read")) {
          expect(role).toBe("STAFF");
          return route.fulfill({ status: 204 });
        }
        return route.fulfill({ json: { items: [] } });
      });
      await page.goto(
        office + (role === "ADMIN" ? "/admin/support" : "/staff"),
      );
      if (role === "STAFF")
        await page.getByRole("button", { name: "Tư vấn trực tiếp" }).click();
      const filter = page.getByLabel("Lọc tư vấn");
      await filter.selectOption("WAITING");
      await expect(
        page.getByText("11 cuộc tư vấn · 3 tin chưa đọc"),
      ).toBeVisible();
      const pager = page.getByLabel("Phân trang tư vấn");
      await pager.getByText("Sau").click();
      await expect(pager).toContainText("Trang 2 / 2");
      await page.getByRole("button", { name: /TV-000011/ }).click();
      if (role === "ADMIN") {
        await page.locator("select[name=staff]").selectOption("an");
        await page.getByPlaceholder("Lý do phân công").fill("Trực ca");
        await page
          .getByRole("button", { name: "Phân công", exact: true })
          .click();
      }
      await expect(filter).toHaveValue("ACTIVE");
      await expect(pager).toContainText("Trang 1 / 2");
      const panel = page.getByLabel("Cuộc tư vấn");
      await expect(panel).toContainText("TV-000011");
      await expect(panel).toContainText("Xin tư vấn");
      expect(requests.length).toBeGreaterThan(0);
      const draft = page.getByLabel("Tin nhắn tư vấn");
      if (role === "ADMIN") {
        await expect(draft).toHaveCount(0);
      } else {
        await draft.fill("Đang trả lời khách");
        const before = requests.length;
        await page.clock.fastForward(4000);
        await expect.poll(() => requests.length).toBeGreaterThan(before);
        await expect(draft).toHaveValue("Đang trả lời khách");
        offline = true;
        await page.clock.fastForward(4000);
        await expect(page.getByText("Không thể tải tư vấn.")).toBeVisible();
        await expect(draft).toHaveValue("Đang trả lời khách");
        offline = false;
        reassigned = true;
        await page.clock.fastForward(5000);
        await expect(panel).toHaveCount(0);
        const afterTransfer = requests.length;
        await page.clock.fastForward(5000);
        await expect(page.getByText(/10 cuộc tư vấn/)).toBeVisible();
        expect(requests).toHaveLength(afterTransfer);
      }
    },
  );
}

test("mobile support counts unread messages on later pages and retains the thread after reordering", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.clock.install();
  await mockShop(page);
  let changed = false;
  let lookedUp = false;
  await page.route("**/api/v1/support/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/conversations")) {
      const items = Array.from({ length: 11 }, (_, i) =>
        thread(i + 1, "ACTIVE"),
      );
      if (changed) items.reverse();
      return route.fulfill({ json: queue(items, url.searchParams, 5) });
    }
    if (url.pathname.endsWith("/case-11")) {
      lookedUp = true;
      return route.fulfill({ json: thread(11, "ACTIVE") });
    }
    return route.fulfill({ json: [] });
  });
  await page.goto(shop + "/account/address");
  await page.locator(".chat-trigger").click();
  await page.getByText("Gặp nhân viên").click();
  await expect(page.getByText("Gặp nhân viên 3")).toBeVisible();
  const pager = page.getByLabel("Phân trang tư vấn");
  await pager.getByText("Sau").click();
  await pager.getByText("Sau").click();
  await expect(pager).toContainText("Trang 3 / 3");
  await expect(pager.getByText("Sau")).toBeDisabled();
  expect(
    await pager.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: /TV-000011/ }).click();
  const draft = page.getByLabel("Tin nhắn tư vấn");
  await draft.fill("Bản nháp khi đổi trang");
  changed = true;
  await page.clock.fastForward(5000);
  await expect.poll(() => lookedUp).toBe(true);
  await expect(draft).toHaveValue("Bản nháp khi đổi trang");
  await page.getByText("Danh sách tư vấn").click();
  await expect(pager).toContainText("Trang 3 / 3");
  await pager.getByText("Trước").click();
  await expect(pager).toContainText("Trang 2 / 3");
});

test("persistent denial rechecks the customer once and resumes after recovery", async ({
  page,
}) => {
  await page.clock.install();
  const state = await mockShop(page, "A");
  let denied = true;
  state.intercept = (_, path) => {
    if (path === "/support/conversations")
      return denied ? { status: 403, json: {} } : { json: [thread(1)] };
  };
  await page.goto(shop + "/account/address");
  await page.locator(".chat-trigger").click();
  const before = state.called("GET", "/me").length;
  await page.getByText("Gặp nhân viên").click();
  await expect(
    page.getByRole("alert").filter({ hasText: "quyền xem tư vấn" }),
  ).toBeVisible();
  await page.clock.fastForward(5000);
  await expect
    .poll(() => state.called("GET", "/support/conversations").length)
    .toBeGreaterThan(1);
  expect(state.called("GET", "/me")).toHaveLength(before + 1);
  denied = false;
  await page.clock.fastForward(5000);
  await expect(page.getByRole("button", { name: /TV-000001/ })).toBeVisible();
});
