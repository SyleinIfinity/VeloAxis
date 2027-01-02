import { StatusBadge } from "../components/AdminUI";
import type { Order } from "./orderPolicy";
import "./order-status-badges.css";

export function OrderStatusBadges({ order }: { order: Pick<Order, "status" | "payment_status" | "payment_method"> }) {
  return <div className="admin-live-badges admin-order-status-badges">
    <span className="admin-order-status-pair">
      <span className="admin-order-status-caption">Đơn hàng:</span>
      <StatusBadge value={order.status} />
    </span>
    <span className="admin-order-status-pair">
      <span className="admin-order-status-caption">Thanh toán:</span>
      <StatusBadge value={order.payment_status} />
    </span>
    <span className="admin-badge neutral">{order.payment_method === "cod" ? "COD" : "Stripe"}</span>
  </div>;
}
