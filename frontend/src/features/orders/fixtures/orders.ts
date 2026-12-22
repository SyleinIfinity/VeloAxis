import type { Order, OrderStatus, PaymentStatus } from "../model";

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
const iso = (time: number) => new Date(time).toISOString();

export const sampleOrders: Order[] = states.map(([status, payment_status], i) => {
  const unpaid = status === "PENDING_PAYMENT";
  // Đơn chờ thanh toán phải còn hạn tại lúc nạp.
  const created = Date.now() - (unpaid ? 0 : 24 * hour);
  const steps = flow.includes(status)
    ? flow.slice(0, flow.indexOf(status) + 1)
    : [flow[0], status];
  return {
    id: `sample-${i + 1}`,
    number: `VA-SAMPLE${String(i + 1).padStart(2, "0")}`,
    status,
    payment_status,
    items: [
      {
        variant_id: "r1-green-m",
        sku: "r1-green-m",
        product_name: "VeloAxis R1",
        product_slug: "veloaxis-r1",
        color: "Xanh",
        size: "M",
        image: "/catalog/bike-green.svg",
        quantity: 1,
        unit_price: 20900000,
        line_total: 20900000,
      },
    ],
    subtotal: 20900000,
    shipping_fee: 0,
    total: 20900000,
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
    payment_deadline: iso(created + (35 * hour) / 60),
    paid_at: payment_status === "SUCCEEDED" ? iso(created + hour) : undefined,
    history: steps.map((step, n) => ({ status: step, at: iso(created + n * hour) })),
    checkout_eligible:
      payment_status === "PENDING" || payment_status === "FAILED",
    cancel_eligible: unpaid,
  };
});
