import { MAX_PER_SKU } from "../../cart/cart";
import {
  canResumePayment,
  OrderError,
  type CartLine,
  type Order,
  type Quote,
} from "@veloaxis/domain/order-model";
import type { OrderRepository, Owner } from "./repository";

const storageKey = "veloaxis.orders";
const bumpKey = "veloaxis.mock.price";
const redirectKey = "veloaxis.mock.redirect";

type StoredOrder = Order & { owner_id: string };
interface Db {
  orders: StoredOrder[];
  keys: Record<string, { payload: string; order_id: string }>;
}

const isOrder = (order: Partial<StoredOrder> | null) =>
  typeof order?.id === "string" &&
  typeof order.owner_id === "string" &&
  Array.isArray(order.items) &&
  Array.isArray(order.history);

function load(): Db {
  try {
    const db = JSON.parse(sessionStorage.getItem(storageKey) ?? "null") as Db;
    if (Array.isArray(db?.orders) && db.orders.every(isOrder) && db.keys)
      return db;
  } catch {
    // Dữ liệu mẫu hỏng: bắt đầu lại.
  }
  return { orders: [], keys: {} };
}
const save = (db: Db) =>
  sessionStorage.setItem(storageKey, JSON.stringify(db));

function publicOrder({ owner_id, ...order }: StoredOrder): Order {
  void owner_id;
  return order;
}

function find(db: Db, ownerId: string, orderId: string) {
  const order = db.orders.find(
    (o) => o.id === orderId && o.owner_id === ownerId,
  );
  if (!order) throw new OrderError("NOT_FOUND");
  if (
    order.status === "PENDING_PAYMENT" &&
    (order.payment_status === "PENDING" || order.payment_status === "FAILED") &&
    Date.parse(order.payment_deadline) <= Date.now()
  ) {
    order.status = order.payment_status = "EXPIRED";
    order.checkout_eligible = order.cancel_eligible = false;
    order.history.push({ status: "EXPIRED", at: new Date().toISOString() });
    save(db);
  }
  return order;
}

async function buildQuote(items: CartLine[]): Promise<Quote> {
  const { products } = await import("@veloaxis/domain/products");
  const bump = Number(sessionStorage.getItem(bumpKey) ?? 0);
  const lines = items.map(({ variant_id, quantity }) => {
    const product = products.find((p) =>
      p.variants.some((v) => v.id === variant_id),
    );
    const variant = product?.variants.find((v) => v.id === variant_id);
    if (!product || !variant) throw new OrderError("PRODUCT_UNAVAILABLE");
    const unit_price = variant.price + bump;
    const line_total = unit_price * quantity;
    if (
      !variant.inStock ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > MAX_PER_SKU ||
      !Number.isSafeInteger(line_total)
    )
      throw new OrderError("OUT_OF_STOCK");
    return {
      variant_id,
      quantity,
      sku: variant.id,
      product_name: product.name,
      product_slug: product.slug,
      color: variant.color,
      size: variant.size,
      image: variant.image,
      unit_price,
      line_total,
    };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.line_total, 0);
  return {
    items: lines,
    subtotal,
    shipping_fee: 0,
    total: subtotal,
    currency: "VND",
  };
}

export function createLocalOrderRepository(
  owner: Owner,
  scenario = "",
  withSamples = false,
): OrderRepository {
  return {
    async quote(items) {
      if (scenario === "unavailable")
        throw new OrderError("PRODUCT_UNAVAILABLE");
      return buildQuote(items);
    },
    async createOrder(input, idempotencyKey) {
      const payload = JSON.stringify(input);
      const mapKey = `${owner.id}:${idempotencyKey}`;
      const db = load();
      const known = db.keys[mapKey];
      if (known) {
        if (known.payload !== payload)
          throw new OrderError("IDEMPOTENCY_CONFLICT");
        return publicOrder(find(db, owner.id, known.order_id));
      }
      if (scenario === "out_of_stock") throw new OrderError("OUT_OF_STOCK");
      if (scenario === "price_changed" && !sessionStorage.getItem(bumpKey))
        sessionStorage.setItem(bumpKey, "500000");
      const quote = await buildQuote(input.items);
      if (
        input.items.some(
          (item, i) => item.expected_unit_price !== quote.items[i].unit_price,
        )
      )
        throw new OrderError("PRICE_CHANGED", quote);
      const now = new Date();
      const method = input.payment_method ?? "stripe";
      const status = method === "cod" ? "CONFIRMED" : "PENDING_PAYMENT";
      const id = crypto.randomUUID();
      const order: StoredOrder = {
        ...quote,
        id,
        owner_id: owner.id,
        number: `VA-${id.slice(0, 8).toUpperCase()}`,
        status,
        payment_method: method,
        recipient: input.recipient,
        shipping_address: input.shipping_address,
        email: owner.email,
        created_at: now.toISOString(),
        payment_deadline: new Date(now.getTime() + 35 * 60_000).toISOString(),
        payment_status: "PENDING",
        history: [{ status, at: now.toISOString() }],
        checkout_eligible: method === "stripe",
        cancel_eligible: true,
      };
      db.orders.push(order);
      db.keys[mapKey] = { payload, order_id: id };
      save(db);
      return publicOrder(order);
    },
    async getOrder(id) {
      if (withSamples && id.startsWith("sample-")) await seedSampleOrders(owner.id);
      return publicOrder(find(load(), owner.id, id));
    },
    async listOrders() {
      if (withSamples) await seedSampleOrders(owner.id);
      const db = load();
      return db.orders
        .filter((o) => o.owner_id === owner.id)
        .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
        .map((o) => publicOrder(find(db, owner.id, o.id)));
    },
    async cancel(orderId) {
      const db = load();
      const order = find(db, owner.id, orderId);
      if (
        (order.status !== "PENDING_PAYMENT" &&
          !(order.payment_method === "cod" && order.status === "CONFIRMED")) ||
        !order.cancel_eligible ||
        order.payment_status === "SUCCEEDED" ||
        order.cancel_pending
      )
        throw new OrderError("NOT_ELIGIBLE");

      order.checkout_eligible = order.cancel_eligible = false;
      if (order.payment_status === "PENDING" || order.payment_status === "FAILED") {
        // Mô phỏng đã đóng phiên an toàn. Giữ kết quả của lần thu thất bại.
        if (order.payment_status === "PENDING") order.payment_status = "CANCELLED";
        order.status = "CANCELLED";
        order.history.push({ status: "CANCELLED", at: new Date().toISOString() });
      } else {
        order.cancel_pending = true;
        order.payment_status = "REVIEW_REQUIRED";
      }
      save(db);
      return publicOrder(order);
    },
    async startCheckout(orderId) {
      const db = load();
      const order = find(db, owner.id, orderId);
      if (!canResumePayment(order))
        throw new OrderError("NOT_ELIGIBLE");
      if (
        scenario === "redirect_error" &&
        !sessionStorage.getItem(redirectKey)
      ) {
        sessionStorage.setItem(redirectKey, "1");
        throw new OrderError("REDIRECT_FAILED");
      }
      order.payment_status = "PENDING";
      save(db);
      return {
        payment_id: `pay-${order.id}`,
        status: order.payment_status,
        checkout_url: `/checkout/mock-payment/${order.id}`,
        expires_at: order.payment_deadline,
      };
    },
  };
}

// Nạp đơn mẫu cho một tài khoản (dùng cho màn đơn hàng).
export async function seedSampleOrders(ownerId: string) {
  const { sampleOrders } = await import("@veloaxis/domain/order-fixtures");
  const db = load();
  let changed = false;
  for (const sample of sampleOrders) {
    const stored = db.orders.find((o) => o.id === sample.id && o.owner_id === ownerId);
    if (!stored) {
      db.orders.push({ ...sample, owner_id: ownerId });
      changed = true;
      continue;
    }
    // Tab đã nạp mẫu trước khi catalog bỏ SVG vẫn giữ nguyên đơn và lịch sử.
    for (const line of stored.items) {
      if (!line.image?.endsWith(".svg")) continue;
      const source = sample.items.find((item) => item.variant_id === line.variant_id);
      if (source) {
        line.image = source.image;
        changed = true;
      }
    }
  }
  if (changed) save(db);
}

export type Outcome =
  | "success"
  | "failed"
  | "cancelled"
  | "expired"
  | "review"
  | "processing";

export function simulatePayment(
  ownerId: string,
  orderId: string,
  outcome: Outcome,
) {
  const db = load();
  const order = find(db, ownerId, orderId);
  if (order.status !== "PENDING_PAYMENT" || order.cancel_pending) return;
  const at = new Date().toISOString();
  const result = {
    success: ["SUCCEEDED", "CONFIRMED", false],
    failed: ["FAILED", "PENDING_PAYMENT", true],
    cancelled: ["CANCELLED", "CANCELLED", false],
    expired: ["EXPIRED", "EXPIRED", false],
    review: ["REVIEW_REQUIRED", "PENDING_PAYMENT", false],
    processing: ["PROCESSING", "PENDING_PAYMENT", false],
  } as const;
  const [payment, status, eligible] = result[outcome];
  if (status !== order.status) order.history.push({ status, at });
  order.payment_status = payment;
  order.status = status;
  order.checkout_eligible = eligible;
  order.cancel_eligible = eligible || payment === "PROCESSING";
  if (outcome === "success") order.paid_at = at;
  save(db);
}
