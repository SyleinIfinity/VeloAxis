import { api, extractApiError, mutationHeaders } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { isLocalCatalog } from "../../catalog/api/repository";
import { createLocalOrderRepository } from "./localRepository";
import {
  OrderError,
  type CartLine,
  type CheckoutSession,
  type CreateOrderInput,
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
    address?: ShippingAddress,
    voucherId?: string | null,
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
    voucher_snapshot: dto.voucher_snapshot ?? null,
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
    assigned_staff_id: dto.assigned_staff_id ?? null,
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

function mapErrorCode(raw: unknown): OrderErrorCode {
  const txt = typeof raw === "string" ? raw : "";
  if (txt.includes("PRICE_CHANGED")) return "PRICE_CHANGED";
  if (txt.includes("OUT_OF_STOCK")) return "OUT_OF_STOCK";
  if (txt.includes("PRODUCT_UNAVAILABLE")) return "PRODUCT_UNAVAILABLE";
  if (txt.includes("VOUCHER_HELD")) return "VOUCHER_HELD";
  if (txt.includes("VOUCHER")) return "VOUCHER_UNAVAILABLE";
  return "NOT_ELIGIBLE";
}

// Reuse the key if the redirect response was lost in transit.
const checkoutKeys = new Map<string, string>();

export function getOrderRepository(owner: Owner, scenario?: string): OrderRepository {
  if (isLocalOrders) {
    return createLocalOrderRepository(owner, scenario, false);
  }
  return {
    quote: async (items, _address, voucherId) => {
      const { data, error, response } = await api.POST("/api/v1/checkout/quote", {
        headers: mutationHeaders,
        body: {
          items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
          voucher_id: voucherId || null,
        },
      });
      if (!data || !response.ok) {
        const msg = extractApiError(error, response.status, "Chưa báo giá được.").message;
        throw new OrderError(mapErrorCode(msg));
      }
      return {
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
        params: { header: { "Idempotency-Key": idempotencyKey } },
        headers: { ...mutationHeaders, "Idempotency-Key": idempotencyKey },
        body: {
          items: input.items.map((i) => ({
            variant_id: i.variant_id,
            quantity: i.quantity,
            expected_unit_price: i.expected_unit_price,
          })),
          recipient: {
            full_name: input.recipient.full_name,
            phone: input.recipient.phone,
            email: input.recipient.email ?? null,
          },
          shipping_address: {
            country: "VN",
            province_code: input.shipping_address.province_code ?? "",
            province_name: input.shipping_address.province,
            ward_code: input.shipping_address.ward_code ?? "",
            ward_name: input.shipping_address.ward,
            street_address: input.shipping_address.street_address,
            note: input.shipping_address.note ?? null,
          },
          voucher_id: input.voucher_id ?? null,
          expected_discount_amount: input.expected_discount_amount ?? null,
          expected_total: input.expected_total ?? null,
          payment_method: input.payment_method === "cod" ? "COD" : "STRIPE",
        },
      });
      if (!data || !response.ok) {
        const apiErr = extractApiError(error, response.status, "Chưa tạo được đơn.");
        throw new OrderError(mapErrorCode(apiErr.message));
      }
      return toOrder(data);
    },

    getOrder: async (id) => {
      const { data, error, response } = await api.GET("/api/v1/orders/{order_id}", {
        params: { path: { order_id: id } },
      });
      if (response.status === 404) throw new OrderError("NOT_FOUND");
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
