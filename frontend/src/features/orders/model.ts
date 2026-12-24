export type OrderStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "PREPARING"
  | "SHIPPING"
  | "COMPLETED"
  | "CANCELLED"
  | "EXPIRED";
export type PaymentStatus =
  | "CREATING"
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED"
  | "REVIEW_REQUIRED";

export interface CartLine {
  variant_id: string;
  quantity: number;
}
export interface OrderLine extends CartLine {
  sku: string;
  product_name: string;
  product_slug: string;
  color: string;
  size: string;
  image: string;
  unit_price: number;
  line_total: number;
}
export interface Recipient {
  full_name: string;
  phone: string;
}
export interface ShippingAddress {
  country: "VN";
  province: string;
  ward: string;
  street_address: string;
  note?: string;
}
export interface Quote {
  items: OrderLine[];
  subtotal: number;
  shipping_fee: number;
  total: number;
  currency: "VND";
}
export interface Order extends Quote {
  id: string;
  number: string;
  status: OrderStatus;
  recipient: Recipient;
  shipping_address: ShippingAddress;
  email: string;
  created_at: string;
  payment_deadline: string;
  payment_status: PaymentStatus;
  payment_method?: "stripe" | "cod";
  stripe_mode?: string | null;
  paid_at?: string;
  history: { status: OrderStatus; at: string }[];
  checkout_eligible: boolean;
  cancel_eligible: boolean;
  // Bản local ghi lại yêu cầu hủy đang đối soát (HTTP 202 khi tích hợp).
  cancel_pending?: boolean;
}

export function canResumePayment(order: Order) {
  return (
    order.status === "PENDING_PAYMENT" &&
    order.checkout_eligible &&
    !order.cancel_pending &&
    (order.payment_status === "PENDING" || order.payment_status === "FAILED") &&
    Date.parse(order.payment_deadline) > Date.now()
  );
}
export interface CreateOrderInput {
  items: (CartLine & { expected_unit_price: number })[];
  recipient: Recipient;
  shipping_address: ShippingAddress;
  payment_method?: PaymentMethod;
}
export type PaymentMethod = "stripe" | "cod";
export interface CheckoutSession {
  payment_id: string;
  status: PaymentStatus;
  checkout_url?: string;
  expires_at?: string;
}

export type OrderErrorCode =
  | "PRICE_CHANGED"
  | "OUT_OF_STOCK"
  | "PRODUCT_UNAVAILABLE"
  | "IDEMPOTENCY_CONFLICT"
  | "NOT_FOUND"
  | "NOT_ELIGIBLE"
  | "REDIRECT_FAILED";

export class OrderError extends Error {
  constructor(
    readonly code: OrderErrorCode,
    readonly quote?: Quote,
  ) {
    super(code);
  }
}

export type PaymentView =
  | "review"
  | "placed"
  | "cancelled"
  | "expired"
  | "success"
  | "failed"
  | "confirming";

// Thứ tự quan trọng: tiền đã thu mà đơn không nhận được phải đối soát trước.
export function paymentView({
  status,
  payment_status,
  cancel_pending,
  payment_method,
}: Pick<
  Order,
  "status" | "payment_status" | "cancel_pending" | "payment_method"
>): PaymentView {
  const unallocated =
    status === "PENDING_PAYMENT" ||
    status === "CANCELLED" ||
    status === "EXPIRED";
  if (
    cancel_pending ||
    payment_status === "REVIEW_REQUIRED" ||
    (payment_status === "SUCCEEDED" && unallocated)
  )
    return "review";
  if (status === "CANCELLED") return "cancelled";
  if (status === "EXPIRED") return "expired";
  // COD: đơn đã nhận, tiền thu khi giao.
  if (payment_method === "cod" && status !== "PENDING_PAYMENT") return "placed";
  if (payment_status === "SUCCEEDED") return "success";
  if (payment_status === "FAILED") return "failed";
  return "confirming";
}
