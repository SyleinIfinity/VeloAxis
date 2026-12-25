import type { OrderStatus, PaymentMethod, PaymentStatus } from "../../orders/model";
import type { AdminOrder, EmailLog } from "./admin";

export const adminOrderStatusLabels: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Chờ thanh toán", CONFIRMED: "Đã xác nhận", PREPARING: "Đang chuẩn bị",
  SHIPPING: "Đang giao", COMPLETED: "Hoàn thành", CANCELLED: "Đã hủy", EXPIRED: "Hết hạn",
};
export const adminPaymentStatusLabels: Record<PaymentStatus, string> = {
  CREATING: "Đang tạo phiên", PENDING: "Chưa thanh toán", PROCESSING: "Đang xử lý",
  SUCCEEDED: "Đã thu", FAILED: "Thất bại", CANCELLED: "Đã đóng phiên",
  EXPIRED: "Phiên hết hạn", REVIEW_REQUIRED: "Cần đối soát",
};

// Các fixture cũ không có payment_method; trước khi có COD tất cả đều dùng Stripe.
export function orderPaymentMethod(order: Pick<AdminOrder, "payment_method">): PaymentMethod {
  return order.payment_method === "cod" ? "cod" : "stripe";
}
export function orderMethodLabel(order: Pick<AdminOrder, "payment_method">) {
  return orderPaymentMethod(order) === "cod" ? "COD" : "Stripe";
}

const acceptedStatuses: OrderStatus[] = ["CONFIRMED", "PREPARING", "SHIPPING", "COMPLETED"];
export function isAllocatedPayment(order: AdminOrder) {
  return order.payment_status === "SUCCEEDED" && Number.isFinite(Date.parse(order.paid_at ?? "")) && acceptedStatuses.includes(order.status) &&
    (orderPaymentMethod(order) !== "cod" || order.status === "COMPLETED");
}
function hasCapturedPayment(order: AdminOrder) {
  return order.payment_status === "SUCCEEDED" || Boolean(order.paid_at) || order.payments.some((attempt) => attempt.status === "SUCCEEDED");
}
export function needsOrderReconciliation(order: AdminOrder) {
  return Boolean(order.cancel_pending || order.reconciliationRequested || order.payment_status === "REVIEW_REQUIRED" ||
    order.payments.some((attempt) => attempt.status === "REVIEW_REQUIRED") ||
    (hasCapturedPayment(order) && !isAllocatedPayment(order)));
}
export function canRequestOrderReconciliation(order: AdminOrder) {
  return !order.reconciliationRequested && (needsOrderReconciliation(order) ||
    order.payment_status === "CREATING" || order.payment_status === "PROCESSING");
}

export const orderQuickFilters = [
  ["all", "Tất cả"], ["pending", "Chờ thanh toán"], ["handling", "Cần xử lý"],
  ["shipping", "Đang giao"], ["completed", "Hoàn tất"], ["cancelled", "Đã hủy"],
  ["expired", "Hết hạn"],
] as const;
export type OrderQuickFilter = typeof orderQuickFilters[number][0];

export interface OrderFilters {
  query: string;
  status: OrderQuickFilter;
  payment: PaymentStatus | "all";
  method: PaymentMethod | "all";
  from: string;
  to: string;
}
export const emptyOrderFilters: OrderFilters = { query: "", status: "all", payment: "all", method: "all", from: "", to: "" };

export function matchesOrderStatus(order: AdminOrder, filter: OrderQuickFilter) {
  switch (filter) {
    case "all": return true;
    case "pending": return order.status === "PENDING_PAYMENT";
    case "handling": return order.status === "CONFIRMED" || order.status === "PREPARING";
    case "shipping": return order.status === "SHIPPING";
    case "completed": return order.status === "COMPLETED";
    case "cancelled": return order.status === "CANCELLED";
    case "expired": return order.status === "EXPIRED";
  }
}

const vnDayFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" });
export function vietnamOrderDay(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = vnDayFormatter.formatToParts(date);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value ?? "").join("-");
}
function normalizeSearch(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").trim();
}
export function filterAdminOrders(orders: readonly AdminOrder[], filters: OrderFilters) {
  const query = normalizeSearch(filters.query);
  return orders.filter((order) => {
    const day = vietnamOrderDay(order.created_at);
    const text = normalizeSearch([order.number, order.recipient.full_name, order.recipient.phone, order.email].join(" "));
    const phoneMatch = /^[+\d\s().-]+$/.test(query) && query.replace(/\D/g, "") !== "" && order.recipient.phone.replace(/\D/g, "").includes(query.replace(/\D/g, ""));
    return (!query || text.includes(query) || phoneMatch) && matchesOrderStatus(order, filters.status) &&
      (filters.payment === "all" || order.payment_status === filters.payment) &&
      (filters.method === "all" || orderPaymentMethod(order) === filters.method) &&
      (!filters.from || (day && day >= filters.from)) && (!filters.to || (day && day <= filters.to));
  }).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

export function nextAdminOrderStatus(order: AdminOrder): OrderStatus | null {
  if (needsOrderReconciliation(order)) return null;
  const codUnpaid = orderPaymentMethod(order) === "cod" && order.payment_status === "PENDING" && !hasCapturedPayment(order);
  if (!isAllocatedPayment(order) && !codUnpaid) return null;
  switch (order.status) {
    case "CONFIRMED": return "PREPARING";
    case "PREPARING": return "SHIPPING";
    case "SHIPPING": return "COMPLETED";
    default: return null;
  }
}

export function orderActionLabel(order: AdminOrder, next: OrderStatus) {
  if (next === "PREPARING") return "Chuẩn bị hàng";
  if (next === "SHIPPING") return "Bắt đầu giao";
  if (next === "COMPLETED") return orderPaymentMethod(order) === "cod" && order.payment_status === "PENDING"
    ? "Xác nhận giao & thu COD" : "Xác nhận giao hàng";
  return adminOrderStatusLabels[next];
}

// Chỉ dùng với AdminStore preview, không xác nhận tiền/thay đổi tồn thực tế.
export function advancePreviewOrder(order: AdminOrder, to: OrderStatus, at: string): AdminOrder {
  if (nextAdminOrderStatus(order) !== to) return order;
  const collectCod = to === "COMPLETED" && orderPaymentMethod(order) === "cod" && order.payment_status === "PENDING";
  return {
    ...order, status: to, cancel_eligible: false, checkout_eligible: false,
    payment_status: collectCod ? "SUCCEEDED" : order.payment_status,
    paid_at: collectCod ? at : order.paid_at,
    payments: collectCod ? [...order.payments, {
      id: `cod-collection-${order.id}`, reference: `COD-${order.number}`, createdAt: at, amount: order.total, status: "SUCCEEDED",
    }] : order.payments,
    history: [...order.history, { status: to, at, actor: "Quản trị viên", reason: collectCod ? "Xác nhận đã giao và thu đủ COD (dữ liệu mẫu)." : orderActionLabel(order, to) }],
  };
}

export function canCancelAdminOrder(order: AdminOrder) {
  const allowedStatus = order.status === "PENDING_PAYMENT" || (orderPaymentMethod(order) === "cod" && order.status === "CONFIRMED");
  return allowedStatus && order.cancel_eligible && !needsOrderReconciliation(order) && !hasCapturedPayment(order) &&
    (["PENDING", "FAILED", "PROCESSING", "CREATING"] as PaymentStatus[]).includes(order.payment_status);
}

export function cancelPreviewOrder(order: AdminOrder, reason: string, at: string): AdminOrder {
  if (!reason.trim() || !canCancelAdminOrder(order)) return order;
  const uncertain = order.payment_status === "CREATING" || order.payment_status === "PROCESSING" ||
    order.payments.some((attempt) => attempt.status === "CREATING" || attempt.status === "PROCESSING" || attempt.status === "REVIEW_REQUIRED");
  const cancellation = { cancelReason: reason.trim(), cancelRequestedAt: at, cancel_eligible: false, checkout_eligible: false };
  // Luồng Stripe mẫu mô phỏng đóng phiên an toàn; giao dịch chưa rõ thì không hủy.
  if (uncertain) return {
    ...order, ...cancellation, cancel_pending: true, reconciliationRequested: true,
    reconciliationRequestedAt: at, payment_status: "REVIEW_REQUIRED",
  };
  return {
    ...order, ...cancellation, status: "CANCELLED", cancel_pending: false,
    payment_status: order.payment_status === "PENDING" ? "CANCELLED" : order.payment_status,
    payments: order.payments.map((attempt) => attempt.status === "PENDING" ? { ...attempt, status: "CANCELLED" } : attempt),
    history: [...order.history, { status: "CANCELLED", at, actor: "Quản trị viên", reason: reason.trim() }],
  };
}

export function reconcilePreviewOrder(order: AdminOrder, at: string): AdminOrder {
  if (!canRequestOrderReconciliation(order)) return order;
  // Ghi yêu cầu đối soát; không ghi đè bằng chứng khoản thu hoặc kết quả của các attempt.
  return { ...order, reconciliationRequested: true, reconciliationRequestedAt: at,
    payment_status: hasCapturedPayment(order) ? order.payment_status : "REVIEW_REQUIRED",
    checkout_eligible: false, cancel_eligible: false };
}
export function newestFirst<T>(entries: readonly T[], date: (entry: T) => string): T[] {
  return [...entries].reverse().sort((a, b) => Date.parse(date(b)) - Date.parse(date(a)));
}
export function canRetryOrderEmail(order: AdminOrder, sourceId: string) {
  const latest = newestFirst(order.emails, (entry) => entry.createdAt)[0];
  return Boolean(latest && latest.id === sourceId && (latest.status === "FAILED" || latest.status === "UNKNOWN") &&
    !order.emails.some((entry) => entry.status === "QUEUED" || entry.status === "SENDING"));
}
export function retryPreviewOrderEmail(order: AdminOrder, sourceId: string, id: string, at: string): AdminOrder {
  if (!canRetryOrderEmail(order, sourceId)) return order;
  const source = order.emails.find((entry) => entry.id === sourceId);
  if (!source) return order;
  const email: EmailLog = { id, createdAt: at, recipient: source.recipient, status: "QUEUED", provider: source.provider };
  return { ...order, emails: [...order.emails, email] };
}
