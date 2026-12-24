import { api, extractApiError } from "../../../shared/api/client";
import type { components } from "../../../shared/api/generated/schema";
import { mutationHeaders } from "../../account/api";
import { OrderError, type Order, type OrderStatus } from "../model";

export interface OrderFilters {
  status?: OrderStatus;
  q: string;
  page: number;
  page_size: number;
}
function toOrder(data: components["schemas"]["OrderDTO"]): Order {
  return { ...data, paid_at: data.paid_at ?? undefined };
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

// Checkout belongs to Dương's next task; never fall back to a local order.
export async function resumeAccountPayment(id: string) {
  const response = await fetch(
    `/api/v1/orders/${encodeURIComponent(id)}/checkout`,
    { method: "POST", credentials: "include", headers: mutationHeaders },
  );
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
  window.location.assign(url.href);
}
