import { canTrack } from "../../features/orders/tracking";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  useNavigate,
  useOutletContext,
  useSearchParams,
} from "react-router";
import type { UserMe } from "../../features/auth/api";
import { money } from "@veloaxis/domain/catalog";
import { canResumePayment, type Order, type OrderStatus } from "@veloaxis/domain/order-model";
import type { Owner } from "../../features/orders";
import {
  OrderBadges,
  OrderLoadError,
  OrderLoading,
  OrderTime,
  Reorder,
  resumePayment,
  useScreenSignal,
  useOrders,
  usePageRestore,
} from "../../features/orders";
import { ProductImage } from "../../shared/ui/ProductCard";

const tabs: { value?: OrderStatus | "history"; label: string }[] = [
  { label: "Tất cả" },
  { value: "PENDING_PAYMENT", label: "Chờ thanh toán" },
  { value: "CONFIRMED", label: "Đã xác nhận" },
  { value: "PREPARING", label: "Đang chuẩn bị" },
  { value: "SHIPPING", label: "Đang giao" },
  { value: "COMPLETED", label: "Hoàn tất" },
  { value: "history", label: "Lịch sử" },
];
const orderId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function OrderCard({ order, search, owner }: { order: Order; search: string; owner: Owner }) {
  const first = order.items[0];
  const navigate = useNavigate();
  const client = useQueryClient();
  const screenSignal = useScreenSignal();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  usePageRestore(() => setBusy(false));
  // Mỗi trạng thái chỉ có một hành động chính.
  const canPay = canResumePayment(order);
  const tracking = !canPay && canTrack(order.status);
  async function pay() {
    setBusy(true);
    setFailure("");
    try {
      await resumePayment(owner, order.id, navigate, undefined, screenSignal());
    } catch (error) {
      setFailure(error instanceof Error ? error.message : "Chưa mở được trang thanh toán.");
      setBusy(false);
      // Đơn có thể đã đổi trạng thái: đọc lại để bỏ nút không còn dùng được.
      void client.invalidateQueries({ queryKey: ["orders"] });
    }
  }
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
        {failure && (
          <p className="form-alert" role="alert">
            {failure}
          </p>
        )}
        <div className="order-actions order-card-actions">
          {canPay && (
            <button type="button" className="button primary" disabled={busy} onClick={() => void pay()}>
              Thanh toán
            </button>
          )}
          <Reorder items={order.items} secondary={canPay || tracking} />
          <Link
            className="button subtle"
            to={`/account/orders/${order.id}`}
            state={{ search }}
          >
            Xem chi tiết
          </Link>
          {canTrack(order.status) && (<Link
            className={tracking ? "button primary" : "button subtle"}
            to={`/account/orders/${order.id}/tracking`}
            state={{ search }}
          >
            Theo dõi đơn
          </Link>)}
        </div>
      </footer>
    </article>
  );
}
export function OrdersPage() {
  const user = useOutletContext<UserMe>();
  const [params, setParams] = useSearchParams();
  const raw=params.get("status")??"";
  const status = ["CANCELLED","RETURNED","EXPIRED"].includes(raw) ? "history" : tabs.find(
    (t) => t.value && t.value === params.get("status"),
  )?.value;
  const q = params.get("q") ?? "";
  const [search, setSearch] = useState(q);
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const query = useOrders(
    { id: user.id, email: user.email ?? "" },
    { ...(status==="history"?{status_group:status}:{status}), q, page, page_size: 5 },
  );
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / 5));
  useEffect(() => {
    document.title = "Đơn hàng của tôi | VeloAxis";
  }, []);
  useEffect(() => {
    setSearch(q);
  }, [q]);
  // Trên điện thoại, mục đang chọn phải nằm trong vùng nhìn thấy.
  const tabList = useRef<HTMLElement>(null);
  useEffect(() => {
    let current = true;
    const center = () => {
      const list = tabList.current;
      const active = list?.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (current && list && active)
        list.scrollLeft = active.offsetLeft - list.offsetLeft - (list.clientWidth - active.clientWidth) / 2;
    };
    center();
    // Font web tải xong làm các tab rộng thêm: căn lại theo kích thước thật.
    void document.fonts.ready.then(center);
    const observer=new ResizeObserver(center);
    if(tabList.current)observer.observe(tabList.current);
    return () => {
      observer.disconnect();current = false;
    };
  }, [status]);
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
  // Quay về từ trang thanh toán: chỉ mở đúng đơn khi có mã đơn hợp lệ, không đoán đơn gần nhất.
  const returned = params.has("payment") || params.has("session_id");
  const returnedId = params.get("order_id") ?? "";
  if (returned && orderId.test(returnedId))
    return <Navigate to={`/checkout/result/${returnedId}`} replace />;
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
      {returned && (
        <p className="order-note" role="status">
          Chưa xác định được đơn từ trang thanh toán. Hãy mở đơn trong danh sách để xem trạng thái,
          và không thanh toán lại khi đơn chưa rõ kết quả.
        </p>
      )}
      <nav className="order-tabs" ref={tabList} aria-label="Lọc trạng thái đơn hàng">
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
          {status==="history"&&<p>{query.data.total} đơn trong lịch sử</p>}
          {query.data.items.map((order) => (
            <OrderCard
              key={order.id}
              owner={{ id: user.id, email: user.email ?? "" }}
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
