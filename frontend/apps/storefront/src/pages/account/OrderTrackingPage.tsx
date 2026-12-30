import { useEffect, useState } from "react";
import { Link, useLocation, useOutletContext, useParams } from "react-router";
import type { UserMe } from "../../features/auth/api";
import {
  OrderLoadError,
  OrderLoading,
  orderLabels,
  OrderTimeline,
  useAccountOrder,
} from "../../features/orders";
import { ProductImage } from "../../shared/ui/ProductCard";

export function OrderTrackingPage() {
  const user = useOutletContext<UserMe>();
  const { id = "" } = useParams();
  const { state } = useLocation();
  const back =
    typeof state?.search === "string"
      ? `/account/orders?${state.search}`
      : "/account/orders";
  const [copied, setCopied] = useState("");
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
  async function copy() {
    try {
      await navigator.clipboard.writeText(order.number);
      setCopied("Đã sao chép.");
    } catch {
      setCopied("Chưa sao chép được, hãy chọn mã để chép tay.");
    }
  }
  return (
    <div className="order-stack order-detail order-tracking">
      <Link className="order-link" to={back}>
        ← Đơn hàng của tôi
      </Link>
      <div className="account-section-head">
        <div>
          <h1 className="account-heading">Theo dõi đơn hàng</h1>
          <p className="order-code">
            Mã đơn <span>{order.number}</span>{" "}
            <button type="button" className="link-button" aria-label="Sao chép mã đơn" onClick={() => void copy()}>
              Sao chép
            </button>{" "}
            <span role="status">{copied}</span>
          </p>
        </div>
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
          <OrderTimeline history={order.history} />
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
