export type OrderStatus =
  | "PENDING_PAYMENT"
  | "CONFIRMED"
  | "PREPARING"
  | "SHIPPING"
  | "COMPLETED"
  | "CANCELLED"
  | "RETURNED"
  | "EXPIRED";
export type PaymentStatus =
  | "CREATING"
  | "PENDING"
  | "PROCESSING"
  | "SUCCEEDED"
  | "FAILED"
  | "EXPIRED"
  | "CANCELLED"
  | "REFUNDED"
  | "REVIEW_REQUIRED";

export interface CartLine {
  variant_id: string;
  quantity: number;
  selected?: boolean;
}
export interface OrderLine extends CartLine {
  /** Chỉ có ở báo giá. */
  in_stock?: boolean;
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
  email?: string;
}
export interface ShippingAddress {
  country: "VN";
  province: string;
  province_code?: string;
  ward: string;
  ward_code?: string;
  street_address: string;
  note?: string;
}
export interface Quote {
  address_version?: string;
  items: OrderLine[];
  eligible_subtotal?: number;
  subtotal: number;
  discount_amount?: number;
  shipping_fee: number;
  total: number;
  currency: "VND";
  voucher_applied?: boolean;
  voucher_reason?: string | null;
  voucher_reason_code?: string | null;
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
  voucher_snapshot?: Record<string, unknown> | null;
  assigned_staff_id?: string | null;
  version?: number;
  history: { status: OrderStatus; from_status?: string; reason?: string; at: string }[];
  checkout_eligible: boolean;
  cancel_eligible: boolean;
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
/** Nguồn địa chỉ giao: bản ghi đã lưu dùng nguyên vẹn, hoặc địa chỉ nhập riêng. */
export interface Destination {
  address_id?: string;
  shipping_address?: ShippingAddress;
}
export interface CreateOrderInput {
  /** Có giá trị thì máy chủ lấy người nhận và nơi giao từ sổ địa chỉ. */
  address_id?: string;
  address_version?: string;
  /** Chỉ gửi khi đặt từ giỏ máy chủ. */
  cart_version?: number;
  items: (CartLine & { expected_unit_price: number })[];
  recipient: Recipient;
  shipping_address: ShippingAddress;
  voucher_id?: string | null;
  expected_discount_amount?: number;
  expected_total?: number;
  payment_method?: PaymentMethod;
}
export type PaymentMethod = "stripe" | "cod";
export interface CheckoutSession {
  payment_id: string;
  transaction_code?: string;
  status: PaymentStatus;
  checkout_url?: string;
  expires_at?: string;
}

export type OrderErrorCode =
  | "PRICE_CHANGED"
  | "OUT_OF_STOCK"
  | "PRODUCT_UNAVAILABLE"
  | "VOUCHER_UNAVAILABLE"
  | "VOUCHER_HELD"
  | "IDEMPOTENCY_CONFLICT"
  | "NOT_FOUND"
  | "NOT_ELIGIBLE"
  | "CART_CHANGED"
  | "CUSTOMER_CHANGED"
  | "ADDRESS_CHANGED"
  | "ADDRESS_INVALID"
  | "REDIRECT_FAILED";

export class OrderError extends Error {
  constructor(
    readonly code: OrderErrorCode,
    readonly quote?: Quote,
    /** Lỗi 422 theo trường của biểu mẫu. */
    readonly fields?: { full_name?: string; phone?: string },
  ) {
    super(code);
  }
}

export type PaymentView =
  | "review"
  | "returned"
  | "refunded"
  | "placed"
  | "cancelled"
  | "expired"
  | "success"
  | "failed"
  | "confirming";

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
  if (payment_status === "REFUNDED") return "refunded";
  if (status === "RETURNED") return "returned";
  if (payment_status === "SUCCEEDED") return "success";
  if (payment_method === "cod" && status !== "PENDING_PAYMENT") return "placed";
  if (payment_status === "FAILED") return "failed";
  return "confirming";
}
