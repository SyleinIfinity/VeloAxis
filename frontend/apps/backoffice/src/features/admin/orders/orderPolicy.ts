import type { components } from "@veloaxis/api-client/schema";

export type Order = components["schemas"]["AdminOrderDTO"];
export type OrderStatus = Order["status"];
export type Payment = Order["payments"][number];

export const orderStatuses: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Chờ thanh toán",
  CONFIRMED: "Đã xác nhận",
  PREPARING: "Đang chuẩn bị",
  SHIPPING: "Đang giao",
  COMPLETED: "Hoàn thành",
  RETURNED: "Đã nhận lại hàng",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
};

export function orderPolicy(order: Order) {
  const closed = ["COMPLETED", "RETURNED", "CANCELLED", "EXPIRED"].includes(order.status);
  const returnPending = order.status === "SHIPPING" && order.history.some(entry => entry.event_kind === "RETURN_REQUESTED");
  const review = order.payment_status === "REVIEW_REQUIRED" || order.payments.some(payment => payment.review_required || payment.status === "REVIEW_REQUIRED" || (payment.provider === "STRIPE" && ["CREATING", "PROCESSING"].includes(payment.status)));
  const cod = order.payment_method === "cod";
  const paid = order.payment_status === "SUCCEEDED" && !!order.paid_at && !!order.settled_payment_id &&
    order.payments.some(p => p.id === order.settled_payment_id && p.status === "SUCCEEDED" && p.paid_amount === order.total);
  const next: Partial<Record<OrderStatus, "PREPARING" | "SHIPPING" | "COMPLETED">> = {
    CONFIRMED: "PREPARING", PREPARING: "SHIPPING", SHIPPING: "COMPLETED",
  };
  const canFulfill = !returnPending && !review && (cod || paid);
  return {
    closed, returnPending, review, paid,
    next: canFulfill ? next[order.status] : undefined,
    assign: !closed,
    cancel: order.cancel_eligible,
    collect: cod && !returnPending && !review && order.payment_status === "PENDING" && !order.settled_payment_id && !order.paid_at && order.total > 0 && ["SHIPPING", "COMPLETED"].includes(order.status),
    deliveryFailure: order.status === "SHIPPING" && !returnPending && !review && (cod ? !order.settled_payment_id : paid),
    inspect: returnPending,
  };
}

export function canReconcile(payment: Payment) {
  return payment.provider.toUpperCase() === "STRIPE" && (payment.review_required || ["CREATING", "PENDING", "PROCESSING", "REVIEW_REQUIRED", "FAILED"].includes(payment.status));
}

export function validReturn(ordered: number, received: string, sellable: string) {
  if (!received.trim() || !sellable.trim()) return false;
  const r = Number(received), s = Number(sellable);
  return Number.isSafeInteger(r) && Number.isSafeInteger(s) && s >= 0 && s <= r && r <= ordered;
}
