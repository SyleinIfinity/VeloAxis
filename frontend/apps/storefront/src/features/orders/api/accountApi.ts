import { api, extractApiError } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { mutationHeaders } from "../../account/api";
import {
  canResumePayment,
  OrderError,
  paymentView,
  type Order,
  type OrderStatus,
} from "@veloaxis/domain/order-model";

export interface OrderFilters {
  status?: OrderStatus;
  status_group?: "history";
  q: string;
  page: number;
  page_size: number;
}
function toOrder(data: components["schemas"]["OrderDTO"]): Order {
  return {
    ...data,
    currency: "VND",
    discount_amount: data.discount_amount ?? 0,
    shipping_address: {
      country: "VN",
      province: data.shipping_address.province_name ?? "",
      ward: data.shipping_address.ward_name ?? "",
      street_address: data.shipping_address.street_address,
      note: data.shipping_address.note ?? undefined,
    },
    paid_at: data.paid_at ?? undefined,
    history: data.history.map((h) => ({
      status: h.status,
      from_status: h.from_status ?? undefined,
      reason: h.reason ?? undefined,
      at: h.at,
    })),
  };
}
export async function listAccountOrders(
  filters: OrderFilters,
  signal?: AbortSignal,
) {
  const { data, error, response } = await api.GET("/api/v1/orders", {
    params: { query: filters },
    signal,
  });
  if (!data || !response.ok)
    throw extractApiError(error, response.status, "Chưa tải được đơn hàng.");
  return { ...data, items: data.items.map(toOrder) };
}
export async function getAccountOrder(id: string, signal?: AbortSignal) {
  const { data, error, response } = await api.GET("/api/v1/orders/{order_id}", {
    params: { path: { order_id: id } },
    signal,
  });
  if (response.status === 404 || response.status === 422)
    throw new OrderError("NOT_FOUND");
  if (!data || !response.ok)
    throw extractApiError(error, response.status, "Chưa tải được đơn hàng.");
  return toOrder(data);
}
export async function cancelAccountOrder(id: string) {
  const { data, error, response } = await api.POST(
    "/api/v1/orders/{order_id}/cancel",
    { params: { path: { order_id: id } }, headers: mutationHeaders },
  );
  if (!data || !response.ok)
    throw extractApiError(error, response.status, "Chưa hủy được đơn hàng.");
  return toOrder(data);
}

// Mất phản hồi thì lần sau dùng lại đúng khóa; tách khỏi khóa tạo đơn.
const sessionKeys = new Map<string, string>();

export class PaymentClosedError extends Error {
  constructor() {
    super("Đơn vừa đổi trạng thái. Kiểm tra lại trước khi thanh toán.");
  }
}

/** Bỏ cả liên kết lẫn lỗi nếu khách đã rời màn hình thanh toán. */
export async function resumeAccountPayment(id: string, signal?: AbortSignal) {
  // BrowserRouter có thể đổi URL trước khi React gỡ màn hình và hủy signal.
  const path = window.location.pathname;
  const stillHere = () => !signal?.aborted && window.location.pathname === path;
  try {
    if (stillHere()) await openPayment(id, stillHere);
  } catch (error) {
    if (stillHere()) throw error;
  }
}

async function openPayment(id: string, stillHere: () => boolean) {
  const key =
    sessionKeys.get(id) ??
    (typeof crypto !== "undefined" && "randomUUID" in crypto
      ? `checkout-${id}-${crypto.randomUUID()}`
      : `checkout-${id}-${Date.now()}`);
  sessionKeys.set(id, key);
  const response = await fetch(
    `/api/v1/orders/${encodeURIComponent(id)}/checkout`,
    {
      method: "POST",
      credentials: "include",
      headers: { ...mutationHeaders, "Idempotency-Key": key },
    },
  );
  if (response.status < 500) sessionKeys.delete(id);
  if (!stillHere()) return;
  if (response.status === 404 || response.status === 501)
    throw new Error(
      "Thanh toán tiếp đang chờ kết nối. Đơn hàng của bạn vẫn được giữ nguyên.",
    );
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error(
      "Chưa mở được thanh toán. Vui lòng kiểm tra lại trạng thái đơn.",
    );
  }
  if (!response.ok)
    throw extractApiError(body, response.status, "Chưa mở được thanh toán.");
  if (
    !body ||
    typeof body !== "object" ||
    !("checkout_url" in body) ||
    typeof body.checkout_url !== "string"
  )
    throw new Error("Chưa nhận được liên kết thanh toán.");
  let url: URL;
  try {
    url = new URL(body.checkout_url, window.location.origin);
  } catch {
    throw new Error("Liên kết thanh toán chưa được xác minh.");
  }
  if (
    url.origin !== "https://checkout.stripe.com" ||
    url.username ||
    url.password
  )
    throw new Error("Liên kết thanh toán chưa được xác minh.");
  // Phiên trả về muộn: đơn có thể đã hủy, hết hạn, đang xử lý hoặc cần đối soát.
  if (!stillHere()) return;
  const order = await getAccountOrder(id);
  if (!stillHere()) return;
  if (!canResumePayment(order) || paymentView(order) === "review")
    throw new PaymentClosedError();
  window.location.assign(url.href);
}
