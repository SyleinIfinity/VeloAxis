import assert from "node:assert/strict";
import test from "node:test";
import {
  advancePreviewOrder, cancelPreviewOrder, canCancelAdminOrder, canRequestOrderReconciliation,
  canRetryOrderEmail, emptyOrderFilters, filterAdminOrders, isAllocatedPayment, needsOrderReconciliation,
  newestFirst, nextAdminOrderStatus, orderActionLabel, orderMethodLabel, reconcilePreviewOrder,
  retryPreviewOrderEmail, vietnamOrderDay,
} from "../src/features/admin/model/orders.ts";

const at = "2026-12-26T10:00:00Z";
const before = "2026-12-25T17:30:00Z";
const order = (overrides = {}) => ({
  id: "private-a", number: "VA-TEST01", created_at: before,
  recipient: { full_name: "Đỗ Thành (mẫu)", phone: "090-000-0000" },
  email: "demo@example.com", shipping_address: { country: "VN", province: "Đà Nẵng", ward: "Hải Châu", street_address: "Địa chỉ mẫu" },
  items: [{ variant_id: "v1", product_name: "Xe mẫu", unit_price: 1000000, quantity: 1, line_total: 1000000 }],
  subtotal: 1000000, shipping_fee: 0, total: 1000000, currency: "VND",
  status: "CONFIRMED", payment_method: "stripe", payment_status: "SUCCEEDED",
  paid_at: before, cancel_eligible: false, checkout_eligible: false,
  history: [{ status: "CONFIRMED", at: before }], payments: [], emails: [],
  ...overrides,
});
const stripePending = (overrides = {}) => order({ status: "PENDING_PAYMENT", payment_status: "PENDING",
  paid_at: undefined, cancel_eligible: true, checkout_eligible: true, ...overrides });
const cod = (overrides = {}) => order({ payment_method: "cod", payment_status: "PENDING", paid_at: undefined,
  cancel_eligible: true, ...overrides });
const payment = (status) => ({ id: "payment-1", status, createdAt: before, amount: 1000000, reference: "PAY-1-01" });
const email = (status) => ({ id: "email-1", status, createdAt: before, recipient: "demo@example.com", provider: "Mailtrap Sandbox" });

test("legacy fixtures default to Stripe; explicit COD remains COD", () => {
  assert.equal(orderMethodLabel(order({ payment_method: undefined })), "Stripe");
  assert.equal(orderMethodLabel(cod()), "COD");
});

test("search matches order number, Vietnamese accent-insensitive name, formatted phone, and email, not internal ID", () => {
  for (const query of ["va-test01", "do thanh", "0900000000", "demo@example.com"]) {
    assert.equal(filterAdminOrders([order()], { ...emptyOrderFilters, query }).length, 1, query);
  }
  assert.equal(filterAdminOrders([order()], { ...emptyOrderFilters, query: "private-a" }).length, 0);
});

test("quick filters group confirmed/preparing and distinguish cancelled from expired", () => {
  const states = ["PENDING_PAYMENT", "CONFIRMED", "PREPARING", "SHIPPING", "COMPLETED", "CANCELLED", "EXPIRED"];
  const entries = states.map((status) => order({ id: status, status }));
  const cases = { pending: ["PENDING_PAYMENT"], handling: ["CONFIRMED", "PREPARING"], shipping: ["SHIPPING"], completed: ["COMPLETED"], cancelled: ["CANCELLED"], expired: ["EXPIRED"] };
  for (const [status, expected] of Object.entries(cases)) {
    assert.deepEqual(filterAdminOrders(entries, { ...emptyOrderFilters, status }).map((item) => item.status), expected);
  }
});

test("combined filters use local Vietnam calendar day and sort newest first without mutating", () => {
  assert.equal(vietnamOrderDay(before), "2026-12-26");
  assert.equal(vietnamOrderDay("2026-12-25T16:59:59Z"), "2026-12-25");
  const entries = [cod({ id: "early", created_at: before }), order(), cod({ id: "late", created_at: at })];
  const filtered = filterAdminOrders(entries, { ...emptyOrderFilters, method: "cod", payment: "PENDING", from: "2026-12-26", to: "2026-12-26" });
  assert.deepEqual(filtered.map((item) => item.id), ["late", "early"]);
  assert.equal(entries[0].id, "early");
  assert.equal(filterAdminOrders(entries, { ...emptyOrderFilters, from: "2026-12-27", to: "2026-12-26" }).length, 0);
});

test("paid Stripe follows one forward step at a time; retains snapshot and payment evidence", () => {
  let current = order({ payments: [payment("SUCCEEDED")] });
  const original = current;
  assert.equal(advancePreviewOrder(current, "COMPLETED", at), current);
  for (const state of ["PREPARING", "SHIPPING", "COMPLETED"]) {
    assert.equal(nextAdminOrderStatus(current), state);
    current = advancePreviewOrder(current, state, at);
  }
  assert.equal(current.status, "COMPLETED");
  assert.equal(nextAdminOrderStatus(current), null);
  assert.equal(current.history.length, 4);
  assert.equal(current.history.at(-1).actor, "Quản trị viên");
  assert.equal(current.paid_at, original.paid_at);
  assert.equal(current.payments, original.payments);
  assert.equal(current.items, original.items);
  assert.equal(current.total, original.total);
  assert.equal(advancePreviewOrder(current, "COMPLETED", at), current);
});

test("Stripe cannot manually confirm unpaid or unallocated payment, and locked orders cannot advance", () => {
  for (const entry of [
    stripePending(), stripePending({ payment_status: "SUCCEEDED", paid_at: before }),
    order({ paid_at: undefined }), order({ cancel_pending: true }), order({ reconciliationRequested: true }),
    order({ status: "CANCELLED" }), order({ status: "EXPIRED" }),
  ]) {
    assert.equal(nextAdminOrderStatus(entry), null);
    assert.equal(advancePreviewOrder(entry, "CONFIRMED", at), entry);
    assert.equal(advancePreviewOrder(entry, "PREPARING", at), entry);
  }
});

test("COD may fulfill before payment and collects exactly once only after successful delivery", () => {
  const created = cod();
  const preparing = advancePreviewOrder(created, "PREPARING", at);
  const shipping = advancePreviewOrder(preparing, "SHIPPING", at);
  assert.equal(shipping.payment_status, "PENDING");
  assert.equal(shipping.paid_at, undefined);
  assert.equal(isAllocatedPayment(shipping), false);
  const prematureCollection = { ...shipping, payment_status: "SUCCEEDED", paid_at: at };
  assert.equal(isAllocatedPayment(prematureCollection), false);
  assert.equal(nextAdminOrderStatus(prematureCollection), null);
  assert.equal(orderActionLabel(shipping, "COMPLETED"), "Xác nhận giao & thu COD");
  const completed = advancePreviewOrder(shipping, "COMPLETED", at);
  assert.equal(completed.status, "COMPLETED");
  assert.equal(completed.payment_status, "SUCCEEDED");
  assert.equal(completed.paid_at, at);
  assert.equal(completed.payments.length, 1);
  assert.equal(completed.payments[0].amount, created.total);
  assert.equal(completed.payments[0].status, "SUCCEEDED");
  assert.equal(isAllocatedPayment(completed), true);
  assert.equal(advancePreviewOrder(completed, "COMPLETED", at), completed);
});

test("cancellation requires eligible unpaid order and nonblank reason; cancels pending attempt once", () => {
  const initial = stripePending({ payments: [payment("PENDING")] });
  assert.equal(cancelPreviewOrder(initial, "  ", at), initial);
  const result = cancelPreviewOrder(initial, "  Khách đổi ý  ", at);
  assert.equal(result.status, "CANCELLED");
  assert.equal(result.payment_status, "CANCELLED");
  assert.equal(result.payments[0].status, "CANCELLED");
  assert.equal(result.history.at(-1).reason, "Khách đổi ý");
  assert.equal(result.cancelReason, "Khách đổi ý");
  assert.equal(result.cancel_eligible, false);
  assert.equal(cancelPreviewOrder(result, "Lặp", at), result);
  assert.equal(canCancelAdminOrder(order()), false);
  assert.equal(canCancelAdminOrder(stripePending({ cancel_eligible: false })), false);
});

test("failed attempt is preserved when an eligible unpaid order is cancelled", () => {
  const result = cancelPreviewOrder(stripePending({ payment_status: "FAILED", payments: [payment("FAILED")] }), "Khách đổi ý", at);
  assert.equal(result.status, "CANCELLED");
  assert.equal(result.payment_status, "FAILED");
  assert.equal(result.payments[0].status, "FAILED");
});

test("COD cancelled before preparation only, with no collection", () => {
  const created = cod();
  assert.equal(canCancelAdminOrder(created), true);
  const result = cancelPreviewOrder(created, "Hủy trước khi chuẩn bị", at);
  assert.equal(result.status, "CANCELLED");
  assert.equal(result.paid_at, undefined);
  assert.equal(result.payments.length, 0);
  for (const state of ["PREPARING", "SHIPPING", "COMPLETED", "CANCELLED", "EXPIRED"]) {
    assert.equal(canCancelAdminOrder(cod({ status: state })), false);
  }
});

test("unresolved Stripe attempt leaves status and history unchanged, locks cancellation and creates review flag", () => {
  for (const status of ["CREATING", "PROCESSING"]) {
    const initial = stripePending({ payment_status: status, payments: [payment(status)] });
    const result = cancelPreviewOrder(initial, "Khách yêu cầu hủy", at);
    assert.equal(result.status, "PENDING_PAYMENT");
    assert.equal(result.payment_status, "REVIEW_REQUIRED");
    assert.equal(result.cancel_pending, true);
    assert.equal(result.reconciliationRequested, true);
    assert.equal(result.history, initial.history);
    assert.equal(result.payments, initial.payments);
    assert.equal(nextAdminOrderStatus(result), null);
    assert.equal(cancelPreviewOrder(result, "Lặp", at), result);
  }
});

test("captured or unresolved payments require review; reconcile does not overwrite collected payment evidence", () => {
  const initial = stripePending({ payment_status: "SUCCEEDED", paid_at: before, payments: [payment("SUCCEEDED")] });
  assert.equal(isAllocatedPayment(initial), false);
  assert.equal(needsOrderReconciliation(initial), true);
  assert.equal(canCancelAdminOrder(initial), false);
  const reviewed = reconcilePreviewOrder(initial, at);
  assert.equal(reviewed.status, initial.status);
  assert.equal(reviewed.payment_status, "SUCCEEDED");
  assert.equal(reviewed.payments, initial.payments);
  assert.equal(reviewed.reconciliationRequested, true);
  assert.equal(reconcilePreviewOrder(reviewed, at), reviewed);
  assert.equal(canRequestOrderReconciliation(order()), false);
});

test("email retry creates only one queued log; payment, order state and timeline remain unchanged", () => {
  const initial = order({ emails: [email("FAILED")] });
  assert.equal(canRetryOrderEmail(initial, "email-1"), true);
  const result = retryPreviewOrderEmail(initial, "email-1", "email-2", at);
  assert.equal(result.emails.length, 2);
  assert.equal(result.emails[1].status, "QUEUED");
  assert.equal(result.emails[1].recipient, initial.email);
  assert.equal(result.payment_status, initial.payment_status);
  assert.equal(result.status, initial.status);
  assert.equal(result.history, initial.history);
  assert.equal(result.payments, initial.payments);
  assert.equal(retryPreviewOrderEmail(result, "email-1", "email-3", at), result);
  assert.equal(canRetryOrderEmail(order({ emails: [email("ACCEPTED")] }), "email-1"), false);
  assert.equal(canRetryOrderEmail(order({ emails: [email("UNKNOWN")] }), "email-1"), true);
});

test("timeline newest-first, with append order breaking timestamp ties", () => {
  const history = [{ status: "CONFIRMED", at: before }, { status: "PREPARING", at }, { status: "SHIPPING", at }];
  assert.deepEqual(newestFirst(history, (entry) => entry.at).map((entry) => entry.status), ["SHIPPING", "PREPARING", "CONFIRMED"]);
  assert.equal(history[0].status, "CONFIRMED");
});
