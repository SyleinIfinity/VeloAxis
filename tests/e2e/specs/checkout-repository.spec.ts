import { expect, test, type Page } from "@playwright/test";

const modulePath = "/src/features/orders/api/localRepository.ts";
const owner = { id: "local-password", email: "an@example.com" };
const input = {
  items: [{ variant_id: "r1-green-m", quantity: 2, expected_unit_price: 20900000 }],
  recipient: { full_name: "Nguyễn An", phone: "0901234567" },
  shipping_address: {
    country: "VN",
    province: "Đà Nẵng",
    ward: "Hải Châu",
    street_address: "1 Bạch Đằng",
  },
};

// Chạy mã trong trang để dùng đúng module Vite và sessionStorage thật.
function run<T>(page: Page, body: string): Promise<T> {
  return page.evaluate(
    async ({ modulePath, owner, input, body }) => {
      const mod = await import(modulePath);
      const fn = new Function(
        "mod",
        "owner",
        "input",
        `return (async () => { ${body} })()`,
      );
      return fn(mod, owner, input);
    },
    { modulePath, owner, input, body },
  ) as Promise<T>;
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("same key returns the same order, other payload conflicts, owners are isolated", async ({
  page,
}) => {
  const result = await run<Record<string, unknown>>(
    page,
    `const repo = mod.createLocalOrderRepository(owner);
     const first = await repo.createOrder(input, "key-1");
     const second = await repo.createOrder(input, "key-1");
     const conflict = await repo
       .createOrder({ ...input, recipient: { full_name: "B", phone: "0909999999" } }, "key-1")
       .catch((e) => e.code);
     const other = mod.createLocalOrderRepository({ id: "local-google", email: "x@y.z" });
     const hidden = await other.getOrder(first.id).catch((e) => e.code);
     return { same: first.id === second.id, total: first.total, conflict, hidden,
       count: (await repo.listOrders()).length, others: (await other.listOrders()).length };`,
  );
  expect(result).toEqual({
    same: true,
    total: 41800000,
    conflict: "IDEMPOTENCY_CONFLICT",
    hidden: "NOT_FOUND",
    count: 1,
    others: 0,
  });
});

test("cancellation enforces ownership and eligibility even outside the UI", async ({ page }) => {
  const result = await run<unknown[]>(
    page,
    `const repo = mod.createLocalOrderRepository(owner);
     const other = mod.createLocalOrderRepository({ id: "google-minh", email: owner.email });
     const order = await repo.createOrder(input, "cancel");
     const foreign = await other.cancel(order.id).catch((e) => e.code);
     const foreignPay = await other.startCheckout(order.id).catch((e) => e.code);
     const cancelled = await repo.cancel(order.id);
     const duplicate = await repo.cancel(order.id).catch((e) => e.code);
     const retry = await repo.startCheckout(order.id).catch((e) => e.code);
     const processing = await repo.createOrder(input, "processing");
     mod.simulatePayment(owner.id, processing.id, "processing");
     const request = await repo.cancel(processing.id);
     const retryPending = await repo.startCheckout(processing.id).catch((e) => e.code);
     const duplicatePending = await repo.cancel(processing.id).catch((e) => e.code);
     return [foreign, foreignPay, cancelled.status, duplicate, retry, request.status,
       request.cancel_pending, request.history.length, retryPending, duplicatePending];`,
  );
  expect(result).toEqual([
    "NOT_FOUND", "NOT_FOUND", "CANCELLED", "NOT_ELIGIBLE", "NOT_ELIGIBLE",
    "PENDING_PAYMENT", true, 1, "NOT_ELIGIBLE", "NOT_ELIGIBLE",
  ]);
});

test("rejects sold-out, unknown and changed-price lines", async ({ page }) => {
  const result = await run<unknown[]>(
    page,
    `const repo = mod.createLocalOrderRepository(owner);
     const soldOut = await repo.quote([{ variant_id: "r1-black-l", quantity: 1 }]).catch((e) => e.code);
     const unknown = await repo.quote([{ variant_id: "nope", quantity: 1 }]).catch((e) => e.code);
     const stale = await repo
       .createOrder({ ...input, items: [{ ...input.items[0], expected_unit_price: 1 }] }, "k")
       .catch((e) => [e.code, e.quote.total]);
     return [soldOut, unknown, stale];`,
  );
  expect(result).toEqual([
    "OUT_OF_STOCK",
    "PRODUCT_UNAVAILABLE",
    ["PRICE_CHANGED", 41800000],
  ]);
});

test("corrupt storage is treated as empty", async ({ page }) => {
  await page.evaluate(() => sessionStorage.setItem("veloaxis.orders", "{oops"));
  const count = await run<number>(
    page,
    `return (await mod.createLocalOrderRepository(owner).listOrders()).length;`,
  );
  expect(count).toBe(0);
});

test("overdue unpaid order expires and cannot be paid", async ({ page }) => {
  const result = await run<unknown[]>(
    page,
    `const repo = mod.createLocalOrderRepository(owner);
     const order = await repo.createOrder(input, "k");
     const db = JSON.parse(sessionStorage.getItem("veloaxis.orders"));
     db.orders[0].payment_deadline = "2000-01-01T00:00:00.000Z";
     sessionStorage.setItem("veloaxis.orders", JSON.stringify(db));
     const late = await repo.getOrder(order.id);
     const retry = await repo.startCheckout(order.id).catch((e) => e.code);
     return [late.status, late.checkout_eligible, retry];`,
  );
  expect(result).toEqual(["EXPIRED", false, "NOT_ELIGIBLE"]);
});

test("payment view follows the spec priority", async ({ page }) => {
  const views = await page.evaluate(async () => {
    const path = "/src/features/orders/model.ts";
    const { paymentView } = await import(path);
    return [
      ["PENDING_PAYMENT", "PENDING"],
      ["CONFIRMED", "SUCCEEDED"],
      ["PENDING_PAYMENT", "SUCCEEDED"],
      ["EXPIRED", "SUCCEEDED"],
      ["PENDING_PAYMENT", "REVIEW_REQUIRED"],
      ["PENDING_PAYMENT", "FAILED"],
      ["CANCELLED", "CANCELLED"],
      ["EXPIRED", "EXPIRED"],
    ].map(([status, payment_status]) => paymentView({ status, payment_status }));
  });
  expect(views).toEqual([
    "confirming",
    "success",
    "review",
    "review",
    "review",
    "failed",
    "cancelled",
    "expired",
  ]);
});

test("overdue order with a failed payment also expires", async ({ page }) => {
  const result = await run<unknown[]>(
    page,
    `const repo = mod.createLocalOrderRepository(owner);
     const order = await repo.createOrder(input, "k");
     mod.simulatePayment(owner.id, order.id, "failed");
     const db = JSON.parse(sessionStorage.getItem("veloaxis.orders"));
     db.orders[0].payment_deadline = "2000-01-01T00:00:00.000Z";
     sessionStorage.setItem("veloaxis.orders", JSON.stringify(db));
     const retry = await repo.startCheckout(order.id).catch((e) => e.code);
     return [retry, (await repo.getOrder(order.id)).status];`,
  );
  expect(result).toEqual(["NOT_ELIGIBLE", "EXPIRED"]);
});

test("partly corrupt storage is treated as empty", async ({ page }) => {
  await page.evaluate(() =>
    sessionStorage.setItem("veloaxis.orders", '{"orders":[null],"keys":{}}'),
  );
  const count = await run<number>(
    page,
    `const repo = mod.createLocalOrderRepository(owner);
     const order = await repo.createOrder(input, "k");
     await repo.startCheckout(order.id);
     return (await repo.listOrders()).length;`,
  );
  expect(count).toBe(1);
});

test("sample orders are usable through the repository", async ({ page }) => {
  const result = await run<{
    payments: string[];
    paidWithoutTime: number;
    steps: number;
    checkout: string;
    total: number;
  }>(
    page,
    `await mod.seedSampleOrders(owner.id);
     await mod.seedSampleOrders(owner.id);
     const repo = mod.createLocalOrderRepository(owner);
     const orders = await repo.listOrders();
     const pending = orders.find((o) => o.status === "PENDING_PAYMENT" && o.payment_status === "PENDING");
     return {
       total: orders.length,
       payments: [...new Set(orders.map((o) => o.payment_status))].sort(),
       paidWithoutTime: orders.filter((o) => o.payment_status === "SUCCEEDED" && !o.paid_at).length,
       steps: orders.find((o) => o.status === "COMPLETED").history.length,
       checkout: (await repo.startCheckout(pending.id)).status,
     };`,
  );
  expect(result).toEqual({
    total: 10,
    payments: ["CANCELLED", "EXPIRED", "FAILED", "PENDING", "PROCESSING", "REVIEW_REQUIRED", "SUCCEEDED"],
    paidWithoutTime: 0,
    steps: 5,
    checkout: "PENDING",
  });
});
