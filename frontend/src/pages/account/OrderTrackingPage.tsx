import { useEffect } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router";
import type { UserMe } from "../../features/auth/api";
import {
  OrderLoadError,
  OrderLoading,
  orderLabels,
  OrderTime,
} from "../../features/orders/OrderInfo";
import { useAccountOrder } from "../../features/orders/queries";
import { ProductImage } from "../../shared/ui/ProductCard";

export function OrderTrackingPage() {
  const user = useOutletContext<UserMe>();
  const { id = "" } = useParams();
  const { state } = useLocation();
  const back =
    typeof state?.search === "string"
      ? `/account/orders?${state.search}`
      : "/account/orders";
  const query = useAccountOrder({ id: user.id, email: user.email ?? "" }, id);
  useEffect(() => {
    document.title = "Theo dõi đơn hàng | VeloAxis";
  }, []);
  if (query.isPending) return <OrderLoading />;
  if (query.isError)
    return (
      <OrderLoadError error={query.error} retry={() => void query.refetch()} />
    );
  const order = query.data;
  const history = [...order.history].sort(
    (a, b) => Date.parse(b.at) - Date.parse(a.at),
  );
  return (
    <div className="order-stack order-detail order-tracking">
      <Link className="order-link" to={back}>
        ← Đơn hàng của tôi
      </Link>
      <div className="account-section-head">
        <h1 className="account-heading">Theo dõi đơn hàng {order.number}</h1>
        <Link
          className="button primary"
          to={`/account/orders/${order.id}`}
          state={{ search: state?.search }}
        >
          Xem chi tiết đơn hàng
        </Link>
      </div>
      <div className="order-columns">
        <section className="profile-card">
          <h2>{orderLabels[order.status]}</h2>
          {!history.length ? (
            <p>Chưa có cập nhật vận chuyển.</p>
          ) : (
            <ol className="order-timeline">
              {history.map((event, i) => (
                <li key={`${event.at}-${i}`}>
                  <strong>{orderLabels[event.status]}</strong>
                  <OrderTime at={event.at} />
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="profile-card tracking-package">
          <h2>Kiện hàng gồm</h2>
          {order.items.map((line) => (
            <div className="order-product" key={line.variant_id}>
              <ProductImage src={line.image} alt="" />
              <div>
                <strong>{line.product_name}</strong>
                <p>
                  {[line.color, line.size, `× ${line.quantity}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
