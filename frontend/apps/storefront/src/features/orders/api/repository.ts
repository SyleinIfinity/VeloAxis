import { api, extractApiError, mutationHeaders, type ApiError } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { isLocalCatalog } from "../../catalog/api/repository";
import { createLocalOrderRepository } from "./localRepository";
import {
  OrderError,
  type CartLine,
  type CheckoutSession,
  type CreateOrderInput,
  type Destination,
  type Order,
  type OrderErrorCode,
  type Quote,
  type ShippingAddress,
} from "@veloaxis/domain/order-model";

export interface Owner {
  id: string;
  email: string;
}
export interface OrderRepository {
  quote: (
    items: CartLine[],
    destination?: Destination,
    voucherId?: string | null,
    cartVersion?: number,
  ) => Promise<Quote>;
  createOrder: (
    input: CreateOrderInput,
    idempotencyKey: string,
  ) => Promise<Order>;
  getOrder: (id: string) => Promise<Order>;
  listOrders: () => Promise<Order[]>;
  startCheckout: (orderId: string) => Promise<CheckoutSession>;
  cancel: (orderId: string) => Promise<Order>;
}

export const isLocalOrders = isLocalCatalog;

function toOrder(dto: components["schemas"]["OrderDTO"]): Order {
  return {
    id: dto.id,
    number: dto.number,
    status: dto.status,
    items: dto.items.map((l) => ({
      variant_id: l.variant_id,
      sku: l.sku,
      product_name: l.product_name,
      product_slug: l.product_slug,
      color: l.color,
      size: l.size,
      image: l.image,
      unit_price: l.unit_price,
      quantity: l.quantity,
      line_total: l.line_total,
    })),
    subtotal: dto.subtotal,
    discount_amount: dto.discount_amount ?? 0,
    shipping_fee: dto.shipping_fee,
    total: dto.total,
    currency: "VND",
    recipient: dto.recipient,
    shipping_address: {
      country: "VN",
      province: dto.shipping_address.province_name ?? "",
      ward: dto.shipping_address.ward_name ?? "",
      street_address: dto.shipping_address.street_address,
      note: dto.shipping_address.note ?? undefined,
    },
    email: dto.email,
    created_at: dto.created_at,
    payment_deadline: dto.payment_deadline,
    payment_method: dto.payment_method,
    stripe_mode: dto.stripe_mode ?? null,
    payment_status: dto.payment_status,
    paid_at: dto.paid_at ?? undefined,
    version: dto.version ?? 1,
    history: dto.history.map((h) => ({
      status: h.status,
      from_status: h.from_status ?? undefined,
      reason: h.reason ?? undefined,
      at: h.at,
    })),
    checkout_eligible: dto.checkout_eligible,
    cancel_eligible: dto.cancel_eligible,
  };
}

const toAddressInput = (a: ShippingAddress) => ({
  country: "VN" as const,
  province_code: a.province_code ?? "",
  province_name: a.province,
  ward_code: a.ward_code ?? "",
  ward_name: a.ward,
  street_address: a.street_address,
  note: a.note ?? null,
});

// Đọc mã lỗi của API; thông báo có thể là câu tiếng Việt.
function mapErrorCode({ code, message }: { code: string; message: string }): OrderErrorCode {
  const raw = `${code} ${message}`;
  const txt = typeof raw === "string" ? raw : "";
  if (code === "CUSTOMER_CHANGED" || code === "ADDRESS_CHANGED") return code;
  if (txt.includes("CART_VERSION_CONFLICT") || txt.includes("CART_SELECTION_CHANGED"))
    return "CART_CHANGED";
  if (
    txt.includes("INVALID_LOCATION") ||
    txt.includes("INVALID_SAVED_ADDRESS") ||
    txt.includes("Không tìm thấy địa chỉ")
  )
    return "ADDRESS_INVALID";
  if (txt.includes("PRICE_CHANGED")) return "PRICE_CHANGED";
  if (txt.includes("OUT_OF_STOCK")) return "OUT_OF_STOCK";
  if (txt.includes("PRODUCT_UNAVAILABLE")) return "PRODUCT_UNAVAILABLE";
  if (txt.includes("VOUCHER_HELD")) return "VOUCHER_HELD";
  if (txt.includes("VOUCHER")) return "VOUCHER_UNAVAILABLE";
  return "NOT_ELIGIBLE";
}

// Chỉ nhận lỗi trỏ đúng vào người nhận, theo details[].loc của API.
function recipientFields(error: ApiError) {
  const fields: { full_name?: string; phone?: string } = {};
  if (Array.isArray(error.details))
    for (const item of error.details as { loc?: unknown[]; msg?: string }[]) {
      const last = item?.loc?.at(-1);
      if (last === "phone" || last === "full_name")
        fields[last] = item.msg ?? "Giá trị không hợp lệ.";
    }
  if (error.message.includes("INVALID_RECIPIENT_PHONE"))
    fields.phone = "Số điện thoại người nhận không hợp lệ.";
  return Object.keys(fields).length ? fields : undefined;
}

// Reuse the key if the redirect response was lost in transit.
const checkoutKeys = new Map<string, string>();

export function getOrderRepository(owner: Owner, scenario?: string): OrderRepository {
  if (isLocalOrders) {
    return createLocalOrderRepository(owner, scenario, false);
  }
  return {
    quote: async (items, destination, voucherId, cartVersion) => {
      const { data, error, response } = await api.POST("/api/v1/checkout/quote", {
        params: { header: { "X-Expected-Customer-Id": owner.id } },
        headers: mutationHeaders,
        body: {
          items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
          voucher_id: voucherId || null,
          ...(cartVersion === undefined ? {} : { cart_version: cartVersion }),
          ...(destination?.address_id
            ? { address_id: destination.address_id }
            : destination?.shipping_address
              ? { shipping_address: toAddressInput(destination.shipping_address) }
              : {}),
        },
      });
      if (!data || !response.ok) {
        throw new OrderError(
          mapErrorCode(extractApiError(error, response.status, "Chưa báo giá được.")),
        );
      }
      return {
        address_version: data.address_version ?? undefined,
        items: data.lines.map((l) => ({
          variant_id: l.variant_id,
          sku: l.sku,
          product_name: l.product_name,
          product_slug: l.product_slug,
          color: l.color ?? "",
          size: l.size ?? "",
          image: l.image ?? "",
          unit_price: l.unit_list_price,
          quantity: l.quantity,
          line_total: l.line_total,
          in_stock: l.in_stock,
        })),
        eligible_subtotal: data.eligible_subtotal,
        subtotal: data.subtotal,
        discount_amount: data.discount_amount,
        shipping_fee: data.shipping_fee,
        total: data.total,
        currency: "VND",
        voucher_applied: data.voucher_applied,
        voucher_reason: data.voucher_reason ?? null,
        voucher_reason_code: data.voucher_reason_code ?? null,
      };
    },

    createOrder: async (input, idempotencyKey) => {
      const { data, error, response } = await api.POST("/api/v1/orders", {
        params: { header: { "Idempotency-Key": idempotencyKey, "X-Expected-Customer-Id": owner.id } },
        headers: { ...mutationHeaders, "Idempotency-Key": idempotencyKey },
        body: {
          items: input.items.map((i) => ({
            variant_id: i.variant_id,
            quantity: i.quantity,
            expected_unit_price: i.expected_unit_price,
          })),
          ...(input.address_id
            ? { address_id: input.address_id, address_version: input.address_version }
            : {
                recipient: {
                  full_name: input.recipient.full_name,
                  phone: input.recipient.phone,
                },
                shipping_address: toAddressInput(input.shipping_address),
              }),
          voucher_id: input.voucher_id ?? null,
          ...(input.cart_version === undefined ? {} : { cart_version: input.cart_version }),
          expected_discount_amount: input.expected_discount_amount ?? null,
          expected_total: input.expected_total ?? null,
          payment_method: input.payment_method === "cod" ? "COD" : "STRIPE",
        },
      });
      if (!data || !response.ok) {
        const apiErr = extractApiError(error, response.status, "Chưa tạo được đơn.");
        throw new OrderError(mapErrorCode(apiErr), undefined, recipientFields(apiErr));
      }
      return toOrder(data);
    },

    getOrder: async (id) => {
      const { data, error, response } = await api.GET("/api/v1/orders/{order_id}", {
        params: { path: { order_id: id } },
      });
      if (response.status === 404 || response.status === 422) throw new OrderError("NOT_FOUND");
      if (!data || !response.ok) {
        throw extractApiError(error, response.status, "Chưa tải được đơn hàng.");
      }
      return toOrder(data);
    },

    listOrders: async () => {
      const { data, error, response } = await api.GET("/api/v1/orders", {
        params: { query: { page: 1, page_size: 50 } },
      });
      if (!data || !response.ok) {
        throw extractApiError(error, response.status, "Chưa tải được danh sách đơn.");
      }
      return data.items.map(toOrder);
    },

    startCheckout: async (orderId) => {
      const key = checkoutKeys.get(orderId) ?? (
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? `checkout-${orderId}-${crypto.randomUUID()}`
          : `checkout-${orderId}-${Date.now()}`);
      checkoutKeys.set(orderId, key);
      const { data, error, response } = await api.POST(
        "/api/v1/orders/{order_id}/checkout",
        {
          params: { path: { order_id: orderId } },
          headers: { ...mutationHeaders, "Idempotency-Key": key },
        },
      );
      if (response.status < 500 && checkoutKeys.get(orderId) === key) checkoutKeys.delete(orderId);
      if (!data || !response.ok) {
        throw extractApiError(error, response.status, "Chưa khởi tạo được phiên Stripe.");
      }
      return {
        payment_id: data.payment_id,
        transaction_code: data.transaction_code,
        status: data.status,
        checkout_url: data.checkout_url ?? undefined,
        expires_at: data.expires_at ?? undefined,
      };
    },

    cancel: async (orderId) => {
      const { data, error, response } = await api.POST(
        "/api/v1/orders/{order_id}/cancel",
        {
          params: { path: { order_id: orderId } },
          headers: mutationHeaders,
        },
      );
      if (!data || !response.ok) {
        throw extractApiError(error, response.status, "Chưa hủy được đơn hàng.");
      }
      return toOrder(data);
    },
  };
}
