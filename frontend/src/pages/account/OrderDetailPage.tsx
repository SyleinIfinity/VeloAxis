import { useEffect } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router";
import type { UserMe } from "../../features/auth/api";
import { OrderSummary } from "../../features/checkout/OrderSummary";
import "../../features/checkout/checkout.css";
import type { Order } from "../../features/orders/model";
import { OrderActions } from "../../features/orders/OrderActions";
import {
  OrderBadges,
  orderLabels,
  OrderLoadError,
  OrderLoading,
  OrderTime,
} from "../../features/orders/OrderInfo";
import { useAccountOrder } from "../../features/orders/queries";

function OrderTimeline({ history }: Pick<Order, "history">) {
  return (
    <section className="profile-card" aria-labelledby="timeline-title">
      <h2 id="timeline-title">Tiến trình đơn hàng</h2>
      <ol className="order-timeline">
        {history.map(({ status, at }, index) => (
          <li key={`${at}-${index}`} data-status={status}>
            <strong>{orderLabels[status]}</strong>
            <OrderTime at={at} />
          </li>
        ))}
      </ol>
    </section>
  );
}

function Delivery({ order }: { order: Order }) {
  const { recipient, shipping_address: address, email } = order;
  return (
    <section className="profile-card" aria-labelledby="delivery-title">
      <h2 id="delivery-title">Thông tin nhận hàng</h2>
      <div>
        <strong>{recipient.full_name}</strong>
        <p>{recipient.phone}</p>
        {email && <p>{email}</p>}
      </div>
      <p>
        {[address.street_address, address.ward, address.province]
          .filter(Boolean)
          .join(", ")}
      </p>
      {address.note && <p>Ghi chú: {address.note}</p>}
    </section>
  );
}

export function OrderDetailPage() {
  const user = useOutletContext<UserMe>();
  const owner = { id: user.id, email: user.email ?? "" };
  const { id = "" } = useParams();
  const { state } = useLocation();
  const back =
    typeof state?.search === "string"
      ? `/account/orders?${state.search}`
      : "/account/orders";
  const query = useAccountOrder(owner, id);

  useEffect(() => {
    document.title = "Chi tiết đơn hàng | VeloAxis";
  }, []);

  if (query.isPending) return <OrderLoading />;
  if (query.isError)
    return (
      <OrderLoadError error={query.error} retry={() => void query.refetch()} />
    );

  const order = query.data;
  return (
    <div className="order-stack order-detail">
      <Link className="order-link" to={back}>
        <span aria-hidden="true">←</span> Danh sách đơn hàng
      </Link>
      <section className="profile-card order-overview">
        <div className="order-row">
          <h1>Đơn {order.number}</h1>
          <p>
            Đặt lúc <OrderTime at={order.created_at} />
          </p>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <OrderBadges order={order} />
        </div>
        <p>
          {order.payment_method === "cod"
            ? "Thanh toán khi nhận hàng (COD)"
            : `Stripe${order.stripe_mode === "mock" ? " · Mô phỏng" : order.stripe_mode === "test" ? " · Sandbox" : ""}`}
        </p>
        {order.paid_at && (
          <p>
            Thanh toán lúc <OrderTime at={order.paid_at} />
          </p>
        )}
        <OrderActions key={order.id} order={order} owner={owner} />
        <Link
          className="order-link"
          to={`/account/orders/${order.id}/tracking`}
          state={{ search: state?.search }}
        >
          Theo dõi đơn hàng →
        </Link>
      </section>
      <div className="order-columns">
        <OrderSummary quote={order} showLineTotals />
        <div className="order-stack">
          <OrderTimeline history={order.history} />
          <Delivery order={order} />
        </div>
      </div>
    </div>
  );
}
