import { useEffect, useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  useOutletContext,
  useSearchParams,
} from "react-router";
import type { UserMe } from "../../features/auth/api";
import { money } from "../../features/catalog/model/catalog";
import type { Order, OrderStatus } from "../../features/orders/model";
import {
  OrderBadges,
  OrderLoadError,
  OrderLoading,
  OrderTime,
} from "../../features/orders/OrderInfo";
import { useOrders } from "../../features/orders/queries";
import { Reorder } from "../../features/orders/Reorder";
import { ProductImage } from "../../shared/ui/ProductCard";

const tabs: { value?: OrderStatus; label: string }[] = [
  { label: "Tất cả" },
  { value: "PENDING_PAYMENT", label: "Chờ thanh toán" },
  { value: "CONFIRMED", label: "Đang xử lý" },
  { value: "SHIPPING", label: "Đang giao" },
  { value: "COMPLETED", label: "Hoàn tất" },
  { value: "CANCELLED", label: "Đã hủy" },
];
function OrderCard({ order, search }: { order: Order; search: string }) {
  const first = order.items[0];
  return (
    <article className="order-card" aria-labelledby={order.id}>
      <header className="order-row">
        <h2 id={order.id}>{order.number}</h2>
        <OrderTime at={order.created_at} />
      </header>
      <div className="order-body">
        <div className="order-product">
          {first && (
            <>
              <ProductImage src={first.image} alt="" />
              <div>
                <strong>{first.product_name}</strong>
                <p>
                  {[first.color, first.size, `Số lượng ${first.quantity}`]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {order.items.length > 1 && (
                  <p>+ {order.items.length - 1} sản phẩm khác</p>
                )}
              </div>
            </>
          )}
        </div>
        <OrderBadges order={order} />
      </div>
      <footer>
        <div className="order-row">
          <span>
            Tổng tiền <strong>{money(order.total)}</strong>
          </span>
        </div>
        <div className="order-actions order-card-actions">
          <Reorder items={order.items} />
          <Link
            className="button subtle"
            to={`/account/orders/${order.id}`}
            state={{ search }}
          >
            Xem chi tiết
          </Link>
          <Link
            className="button primary"
            to={`/account/orders/${order.id}/tracking`}
            state={{ search }}
          >
            Theo dõi đơn
          </Link>
        </div>
      </footer>
    </article>
  );
}
export function OrdersPage() {
  const user = useOutletContext<UserMe>();
  const [params, setParams] = useSearchParams();
  const status = tabs.find(
    (t) => t.value && t.value === params.get("status"),
  )?.value;
  const q = params.get("q") ?? "";
  const [search, setSearch] = useState(q);
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const query = useOrders(
    { id: user.id, email: user.email ?? "" },
    { status, q, page, page_size: 5 },
  );
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / 5));
  useEffect(() => {
    document.title = "Đơn hàng của tôi | VeloAxis";
  }, []);
  useEffect(() => {
    setSearch(q);
  }, [q]);
  function update(values: { status?: string; q?: string; page?: number }) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, String(value));
      else next.delete(key);
    }
    setParams(next);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    update({ q: search.trim(), page: 1 });
  }
  const lastPage = Math.min(page, pages);
  if (
    query.isSuccess &&
    params.has("page") &&
    params.get("page") !== String(lastPage)
  ) {
    const canonical = new URLSearchParams(params);
    canonical.set("page", String(lastPage));
    return <Navigate to={{ search: canonical.toString() }} replace />;
  }
  return (
    <>
      <h1 className="account-heading">Đơn hàng của tôi</h1>
      <nav className="order-tabs" aria-label="Lọc trạng thái đơn hàng">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab.label}
            aria-pressed={status === tab.value}
            onClick={() => update({ status: tab.value, page: 1 })}
          >
            {tab.label}
          </button>
        ))}
      </nav>
      <form className="order-search" onSubmit={submit}>
        <label className="sr-only" htmlFor="order-search">
          Mã đơn hoặc tên sản phẩm
        </label>
        <input
          id="order-search"
          type="search"
          maxLength={200}
          placeholder="Mã đơn hoặc tên sản phẩm"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="submit">Tìm đơn hàng</button>
      </form>
      {query.isPending ? (
        <OrderLoading />
      ) : query.isError ? (
        <OrderLoadError
          error={query.error}
          retry={() => void query.refetch()}
        />
      ) : !query.data.items.length ? (
        <div className="state-panel">
          <h2>
            {q || status || page > 1
              ? "Không có đơn hàng phù hợp"
              : "Bạn chưa có đơn hàng"}
          </h2>
          {q || status || page > 1 ? (
            <button
              className="button subtle"
              onClick={() => {
                setParams({});
                setSearch("");
              }}
            >
              Xem tất cả đơn
            </button>
          ) : (
            <Link className="button primary" to="/products">
              Khám phá sản phẩm
            </Link>
          )}
        </div>
      ) : (
        <div className="order-stack">
          {query.data.items.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              search={params.toString()}
            />
          ))}
        </div>
      )}
      {pages > 1 && (
        <nav
          className="pagination order-pages"
          aria-label="Phân trang đơn hàng"
        >
          <button
            disabled={page === 1 || query.isFetching}
            onClick={() => update({ page: page - 1 })}
          >
            Trước
          </button>
          <span aria-live="polite">
            Trang {page} / {pages}
          </span>
          <button
            disabled={page >= pages || query.isFetching}
            onClick={() => update({ page: page + 1 })}
          >
            Sau
          </button>
        </nav>
      )}
    </>
  );
}
