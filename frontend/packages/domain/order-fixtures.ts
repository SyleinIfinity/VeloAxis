import type { Order, OrderLine, OrderStatus, PaymentStatus } from "./order-model";

const states: [OrderStatus, PaymentStatus][] = [
  ["PENDING_PAYMENT", "PENDING"],
  ["PENDING_PAYMENT", "FAILED"],
  ["PENDING_PAYMENT", "PROCESSING"],
  ["PENDING_PAYMENT", "REVIEW_REQUIRED"],
  ["CONFIRMED", "SUCCEEDED"],
  ["PREPARING", "SUCCEEDED"],
  ["SHIPPING", "SUCCEEDED"],
  ["COMPLETED", "SUCCEEDED"],
  ["CANCELLED", "CANCELLED"],
  ["EXPIRED", "EXPIRED"],
];
const flow: OrderStatus[] = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "PREPARING",
  "SHIPPING",
  "COMPLETED",
];
const hour = 3_600_000;
const minute = 60_000;
const iso = (time: number) => new Date(time).toISOString();

// Snapshot độc lập với catalog hiện tại, kể cả khi giá mẫu thay đổi.
const bike: OrderLine = {
  variant_id: "r1-green-m", sku: "r1-green-m", product_name: "VeloAxis R1",
  product_slug: "veloaxis-r1", color: "Xanh", size: "M", image: "/catalog/photos/r1-green.png",
  quantity: 1, unit_price: 20900000, line_total: 20900000,
};
const helmet: OrderLine = {
  variant_id: "helmet-m", sku: "helmet-m", product_name: "Mũ bảo hiểm Aero",
  product_slug: "mu-aero", color: "Cam", size: "M", image: "/catalog/photos/helmet.png",
  quantity: 2, unit_price: 450000, line_total: 900000,
};
const bottle: OrderLine = {
  variant_id: "bottle-default", sku: "bottle-default", product_name: "Bình nước Flow",
  product_slug: "binh-nuoc-flow", color: "", size: "", image: "/catalog/photos/bottle.png",
  quantity: 1, unit_price: 180000, line_total: 180000,
};
const baskets = [[bike], [helmet], [bottle], [bike, helmet], [bike, bottle]];

export const sampleOrders: Order[] = states.map(([status, payment_status], i) => {
  const unpaid = status === "PENDING_PAYMENT";
  // Đơn chờ thanh toán phải còn hạn tại lúc nạp.
  const created = Date.now() - (i + 1) * (unpaid ? 3 * minute : 24 * hour);
  const items = baskets[i % baskets.length];
  const subtotal = items.reduce((sum, line) => sum + line.line_total, 0);
  const steps = flow.includes(status)
    ? flow.slice(0, flow.indexOf(status) + 1)
    : [flow[0], status];
  return {
    id: `sample-${i + 1}`,
    number: `VA-SAMPLE${String(i + 1).padStart(2, "0")}`,
    status,
    payment_status,
    items,
    subtotal,
    shipping_fee: 0,
    total: subtotal,
    currency: "VND",
    recipient: { full_name: "Nguyễn An", phone: "0901234567" },
    shipping_address: {
      country: "VN",
      province: "Đà Nẵng",
      ward: "Hải Châu",
      street_address: "1 Bạch Đằng",
    },
    email: "an@example.com",
    created_at: iso(created),
    payment_deadline: iso(created + 35 * minute),
    paid_at: payment_status === "SUCCEEDED" ? iso(created + 5 * minute) : undefined,
    history: steps.map((step, n) => ({
      status: step,
      at: iso(created + (step === "EXPIRED" ? 35 * minute : n === 1 ? 5 * minute : n * hour)),
    })),
    checkout_eligible:
      payment_status === "PENDING" || payment_status === "FAILED",
    cancel_eligible: unpaid && payment_status !== "REVIEW_REQUIRED",
  };
});
