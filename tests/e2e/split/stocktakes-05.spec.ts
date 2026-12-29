import { expect, test, type Page } from "@playwright/test";

const office = "http://127.0.0.1:5280";
const inventory = "/api/v1/staff/inventory";
const tickets = inventory + "/stocktakes";
const item = {
  variant_id: "fixture-variant",
  product_id: "fixture",
  product_code: "SP-000001",
  product_name: "Mũ bảo hiểm",
  sku: "HELMET-L",
  version: 3,
  on_hand: 5,
  reserved: 2,
  available: 3,
};
const ticket = {
  id: "d293b471-3f9b-45d1-815f-716180f558ab",
  stocktake_code: "PKK-000014",
  status: "PENDING",
  reason: "Kiểm kê cuối ca",
  submitter_name: "Nhân viên kho",
  submitter_code: "NV-000001",
  submitted_at: "2026-12-29T05:30:00Z",
  reviewer_code: null,
  reviewer_name: null,
  review_note: null,
  reviewed_at: null,
  item_count: 1,
  changed_count: 1,
  items: [
    {
      ...item,
      expected_version: 3,
      counted_on_hand: 4,
      delta_on_hand: -1,
      stale: false,
      movement_code: null,
    },
  ],
};

async function start(page: Page, role: "ADMIN" | "STAFF", stale = false) {
  const writes: { path: string; body: Record<string, unknown> }[] = [];
  let state = { ...ticket, items: [{ ...ticket.items[0], stale }] };
  await page.route("**/api/v1/**", (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/v1/internal/me") {
      return route.fulfill({
        json: { role, username: role, employee_code: role === "STAFF" ? "NV-000001" : "QT-000001" },
      });
    }
    if (path === inventory)
      return route.fulfill({ json: [item], headers: { "X-Total-Count": "1" } });
    if (request.method() === "POST") {
      const body = request.postDataJSON();
      writes.push({ path, body });
      if (body.decision) {
        state = {
          ...state,
          status: body.decision === "APPROVE" ? "APPROVED" : "REJECTED",
          review_note: body.note,
        };
      }
      return route.fulfill({ json: state });
    }
    if (path === tickets + "/" + state.id) return route.fulfill({ json: state });
    const items = path === tickets && role === "ADMIN" ? [state] : [];
    return route.fulfill({ json: { items, page: 1, page_size: 10, total: items.length } });
  });
  await page.goto(office + (role === "STAFF" ? "/staff" : "/admin/stocktakes"));
  return writes;
}

test("Staff enters the physical count on mobile without posting a stock adjustment", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  const writes = await start(page, "STAFF");
  await page.getByRole("button", { name: "Kiểm kê kho" }).click();
  await page.getByRole("button", { name: "Lập phiếu kiểm kê" }).click();
  await page.getByRole("button", { name: "Chọn HELMET-L" }).click();
  const count = page.getByLabel("Số đếm HELMET-L");
  const submit = page.getByRole("button", { name: "Gửi phiếu kiểm kê" });
  await page.getByLabel("Lý do kiểm kê").fill(ticket.reason);
  await count.fill("1");
  await expect(submit).toBeDisabled();
  await page.getByRole("button", { name: "Tra cứu tồn kho" }).click();
  await expect(count).toBeHidden();
  await page.getByRole("button", { name: "Kiểm kê kho" }).click();
  await expect(count).toHaveValue("1");
  await count.fill("4");
  await submit.click();
  await expect(page.getByText("Chờ duyệt", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Duyệt phiếu" })).toHaveCount(0);
  expect(writes).toEqual([
    {
      path: tickets,
      body: {
        reason: ticket.reason,
        idempotency_key: expect.any(String),
        items: [{ variant_id: item.variant_id, expected_version: 3, counted_on_hand: 4 }],
      },
    },
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
});

for (const stale of [true, false]) {
  test(
    stale
      ? "Admin must give a reason to reject a stale ticket"
      : "Admin explicitly confirms the whole ticket",
    async ({ page }) => {
      const writes = await start(page, "ADMIN", stale);
      await page.getByRole("button", { name: "Xem phiếu PKK-000014" }).click();
      const approve = page.getByRole("button", { name: "Duyệt phiếu", exact: true });
      const note = "Cần đếm lại sau khi nhập hàng";
      if (stale) {
        await expect(approve).toBeDisabled();
        await page.getByRole("button", { name: "Từ chối" }).click();
        await expect(page.getByRole("button", { name: "Xác nhận từ chối" })).toBeDisabled();
        await page.getByLabel("Lý do từ chối").fill(note);
      } else {
        await approve.click();
      }
      expect(writes).toEqual([]);
      await page
        .getByRole("button", { name: stale ? "Xác nhận từ chối" : "Xác nhận duyệt" })
        .click();
      await expect(
        page.getByText(stale ? "Đã từ chối" : "Đã duyệt", { exact: true }),
      ).toBeVisible();
      expect(writes).toEqual([
        {
          path: "/api/v1/admin/inventory/stocktakes/" + ticket.id + "/review",
          body: { decision: stale ? "REJECT" : "APPROVE", note: stale ? note : null },
        },
      ]);
    },
  );
}
