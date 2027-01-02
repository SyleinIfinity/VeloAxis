import test from "node:test";
import assert from "node:assert/strict";
import { orderPolicy, canReconcile, validReturn } from "../apps/backoffice/src/features/admin/orders/orderPolicy.ts";

const order = (overrides = {}) => ({
  status: "SHIPPING", payment_method: "cod", payment_status: "PENDING", total: 100,
  payments: [], paid_at: null, settled_payment_id: null, history: [], cancel_eligible: false,
  ...overrides,
});
const receipt = {
  id: "payment", provider: "STRIPE", status: "SUCCEEDED", paid_amount: 100,
  review_required: false,
};
test("COD permits finishing delivery and collecting independently while still unpaid", () => {
  const shipping = orderPolicy(order());
  assert.equal(shipping.next, "COMPLETED");
  assert.equal(shipping.collect, true);
  const completed = orderPolicy(order({ status: "COMPLETED" }));
  assert.equal(completed.collect, true);
  assert.equal(completed.next, undefined);
  assert.equal(completed.assign, false);
});
test("collected COD cannot collect again or request return after collection", () => {
  const paid = orderPolicy(order({
    payment_status: "SUCCEEDED", settled_payment_id: "payment", paid_at: "2026-12-29T00:00:00Z",
    payments: [{ ...receipt, provider: "COD" }],
  }));
  assert.equal(paid.collect, false);
  assert.equal(paid.deliveryFailure, false);
  assert.equal(paid.next, "COMPLETED");
});
test("return request stops transition and COD; only pending return can be inspected", () => {
  const pending = orderPolicy(order({ history: [{ event_kind: "RETURN_REQUESTED" }] }));
  assert.equal(pending.inspect, true);
  assert.equal(pending.collect, false);
  assert.equal(pending.next, undefined);
  assert.equal(pending.deliveryFailure, false);
  assert.equal(orderPolicy(order({ status: "RETURNED", history: [{ event_kind: "RETURN_REQUESTED" }] })).inspect, false);
});
test("Stripe needs valid settled receipt; not just a successful aggregate status", () => {
  const base = order({ payment_method: "stripe", status: "CONFIRMED", payment_status: "SUCCEEDED" });
  assert.equal(orderPolicy(base).next, undefined);
  const paid = order({ ...base, paid_at: "2026-12-29T00:00:00Z", settled_payment_id: "payment", payments: [receipt] });
  assert.equal(orderPolicy(paid).next, "PREPARING");
  assert.equal(orderPolicy({ ...paid, payments: [{ ...receipt, paid_amount: 99 }] }).next, undefined);
});
test("an unresolved Stripe attempt locks fulfillment even when another attempt succeeded", () => {
  const paid = order({
    payment_method: "stripe", status: "CONFIRMED", payment_status: "SUCCEEDED",
    paid_at: "2026-12-29T00:00:00Z", settled_payment_id: "payment",
    payments: [receipt, { ...receipt, id: "other", status: "FAILED", review_required: true }],
  });
  assert.equal(orderPolicy(paid).review, true);
  assert.equal(orderPolicy(paid).next, undefined);
  assert.equal(canReconcile(paid.payments[1]), true);
  assert.equal(canReconcile({ ...receipt, provider: "COD" }), false);
});
test("cancel is sourced from the server eligibility flag; no inferred cancellation", () => {
  assert.equal(orderPolicy(order({ status: "PENDING_PAYMENT" })).cancel, false);
  assert.equal(orderPolicy(order({ status: "CONFIRMED", cancel_eligible: true })).cancel, true);
});
test("return quantities: reject empty, fractions, excess, negative, and sellable greater than received", () => {
  assert.equal(validReturn(3, "2", "1"), true);
  assert.equal(validReturn(3, "0", "0"), true);
  for (const [r,s] of [["","0"], ["1.5","1"], ["4","1"], ["-1","0"], ["2","3"], ["2","-1"]]) {
    assert.equal(validReturn(3,r,s), false);
  }
});
