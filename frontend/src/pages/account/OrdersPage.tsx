import { useEffect, useRef } from "react";
import { Link, Navigate, useOutletContext, useSearchParams } from "react-router";
import type { UserMe } from "../../features/auth/api";
import { money } from "../../features/catalog/model/catalog";
import type { Order } from "../../features/orders/model";
import { OrderBadges, OrderLoadError, OrderLoading, OrderTime } from "../../features/orders/OrderInfo";
import { useOrders } from "../../features/orders/queries";
import { ProductImage } from "../../shared/ui/ProductCard";

const pageSize = 5;

function OrderCard({ order, page }: { order: Order; page: number }) {
  const first = order.items[0];
  return (
    <article className="order-card" aria-labelledby={order.id}>
      <header className="order-row">
        <h2 id={order.id}>{order.number}</h2>
        <OrderTime at={order.created_at} />
      </header>
      <div className="order-body">
        <div className="order-product">
          <ProductImage src={first.image} alt="" />
          <div>
            <strong>{first.product_name}</strong>
            <p>{[first.color, first.size, `Số lượng ${first.quantity}`].filter(Boolean).join(" · ")}</p>
            {order.items.length > 1 && <p>+ {order.items.length - 1} sản phẩm khác</p>}
          </div>
        </div>
        <OrderBadges order={order} />
      </div>
      <footer className="order-row">
        <span>Tổng tiền <strong>{money(order.total)}</strong></span>
        <Link
          className="order-link"
          to={`/account/orders/${order.id}`}
          state={{ page }}
          aria-label={`Xem chi tiết ${order.number}`}
        >
          Xem chi tiết <span aria-hidden="true">→</span>
        </Link>
      </footer>
      {order.cancel_pending && <p className="order-note">Yêu cầu hủy đang chờ đối soát.</p>}
    </article>
  );
}

export function OrdersPage() {
  const user = useOutletContext<UserMe>();
  const owner = { id: user.id, email: user.email ?? "" };
  const query = useOrders(owner);
  const [params, setParams] = useSearchParams();
  const title = useRef<HTMLHeadingElement>(null);
  const rawPage = params.get("page");
  const requested = Number(rawPage);
  const orders = query.data ?? [];
  const pages = Math.max(1, Math.ceil(orders.length / pageSize));
  const page = Number.isSafeInteger(requested) && requested > 0
    ? Math.min(requested, pages)
    : 1;

  useEffect(() => {
    document.title = "Đơn hàng của tôi | VeloAxis";
  }, []);

  if (query.isSuccess && rawPage !== null && rawPage !== String(page))
    return <Navigate to={`?page=${page}`} replace />;

  function goTo(next: number) {
    setParams({ page: String(next) });
    title.current?.focus();
    title.current?.scrollIntoView({ block: "start" });
  }

  return (
    <>
      <h1 ref={title} tabIndex={-1}>Đơn hàng của tôi</h1>
      {query.isPending ? (
        <OrderLoading />
      ) : query.isError ? (
        <OrderLoadError error={query.error} retry={() => void query.refetch()} />
      ) : !orders.length ? (
        <div className="state-panel">
          <h2>Bạn chưa có đơn hàng</h2>
          <Link className="button primary" to="/products">Khám phá sản phẩm</Link>
        </div>
      ) : (
        <>
          <div className="order-stack">
            {orders.slice((page - 1) * pageSize, page * pageSize).map((order) => (
              <OrderCard key={order.id} order={order} page={page} />
            ))}
          </div>
          {pages > 1 && (
            <nav aria-label="Phân trang đơn hàng" className="pagination order-pages">
              <button disabled={page === 1} onClick={() => goTo(page - 1)}>Trước</button>
              <span aria-live="polite">Trang {page} / {pages}</span>
              <button disabled={page === pages} onClick={() => goTo(page + 1)}>Sau</button>
            </nav>
          )}
        </>
      )}
    </>
  );
}
