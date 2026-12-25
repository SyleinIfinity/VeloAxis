import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { AdminMasterDetail } from "../../features/admin/components/AdminMasterDetail";
import { AdminIcon, EmptyState, Modal, PageHeader, StatusBadge, formatDate, formatVnd } from "../../features/admin/components/AdminUI";
import { ProductPicture } from "../../features/admin/components/ProductPresentation";
import type { AdminOrder } from "../../features/admin/model/admin";
import {
  adminOrderStatusLabels, adminPaymentStatusLabels, canCancelAdminOrder, canRequestOrderReconciliation,
  canRetryOrderEmail, emptyOrderFilters, filterAdminOrders, needsOrderReconciliation, newestFirst,
  nextAdminOrderStatus, orderActionLabel, orderMethodLabel, orderPaymentMethod, orderQuickFilters,
  type OrderFilters,
} from "../../features/admin/model/orders";
import { useAdminStore } from "../../features/admin/store/AdminStore";
import type { OrderStatus, PaymentStatus } from "../../features/orders/model";

const ordersPath = "/admin/orders";
const orderPath = (id: string) => `${ordersPath}/${encodeURIComponent(id)}`;
const dateLabel = (value?: string) => value && Number.isFinite(Date.parse(value)) ? formatDate(value) : "—";

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const tone = { PENDING_PAYMENT: "warning", CONFIRMED: "info", PREPARING: "info", SHIPPING: "info", COMPLETED: "success", CANCELLED: "danger", EXPIRED: "neutral" }[status];
  return <span className={`admin-badge ${tone}`}><i />{adminOrderStatusLabels[status]}</span>;
}
function PaymentBadge({ status, cod = false }: { status: PaymentStatus; cod?: boolean }) {
  const tone = { CREATING: "neutral", PENDING: "warning", PROCESSING: "info", SUCCEEDED: "success", FAILED: "danger", EXPIRED: "neutral", CANCELLED: "neutral", REVIEW_REQUIRED: "danger" }[status];
  return <span className={`admin-badge ${tone}`}><i />{cod && status === "PENDING" ? "Chưa thu COD" : adminPaymentStatusLabels[status]}</span>;
}

function OrderListItem({ order, selected, onSelect }: { order: AdminOrder; selected: boolean; onSelect: () => void }) {
  const review = needsOrderReconciliation(order);
  const handling = order.status === "CONFIRMED" || order.status === "PREPARING";
  return <button type="button" className={`admin-order-list-row${selected ? " selected" : ""}${review ? " needs-review" : ""}`} aria-current={selected ? "true" : undefined} onClick={onSelect}>
    <span className="admin-order-list-top"><strong>{order.number}</strong><span>{formatVnd(order.total)}</span></span>
    <span className="admin-order-list-time">{dateLabel(order.created_at)}</span>
    <span className="admin-order-list-customer"><strong>{order.recipient.full_name || "Chưa có tên"}</strong><span className="admin-order-method">{orderMethodLabel(order)}</span></span>
    <span className="admin-order-list-badges"><OrderStatusBadge status={order.status} /><PaymentBadge status={order.payment_status} cod={orderPaymentMethod(order) === "cod"} /></span>
    {review ? <span className="admin-order-review-label"><AdminIcon name="alert" size={14} /> {order.cancel_pending ? "Hủy đang chờ đối soát" : "Cần đối soát"}</span> : handling ? <span className="admin-order-handling-label"><AdminIcon name="clock" size={13} /> Cần xử lý</span> : null}
  </button>;
}

function OrderDetail({ order, keepSelected }: { order: AdminOrder; keepSelected: () => void }) {
  const { advanceOrder, cancelOrder, requestReconciliation, retryOrderEmail } = useAdminStore();
  const [confirmation, setConfirmation] = useState<OrderStatus | "cancel" | "reconcile" | null>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const next = nextAdminOrderStatus(order);
  const canCancel = canCancelAdminOrder(order);
  const canReconcile = canRequestOrderReconciliation(order);
  const needsReview = needsOrderReconciliation(order);
  const cod = orderPaymentMethod(order) === "cod";
  const collectCod = next === "COMPLETED" && cod && order.payment_status === "PENDING";
  const history = newestFirst(order.history, (item) => item.at);
  const payments = newestFirst(order.payments, (item) => item.createdAt);
  const emails = newestFirst(order.emails, (item) => item.createdAt);
  const address = [order.shipping_address.street_address, order.shipping_address.ward, order.shipping_address.province, order.shipping_address.country === "VN" ? "Việt Nam" : order.shipping_address.country].filter(Boolean).join(", ");

  function open(action: OrderStatus | "cancel" | "reconcile") {
    keepSelected();
    setReason("");
    setError("");
    setNotice("");
    setConfirmation(action);
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (confirmation === "cancel") {
      if (!canCancel) { setError("Đơn không còn đủ điều kiện hủy."); return; }
      if (!reason.trim()) { setError("Vui lòng nhập lý do hủy."); return; }
      cancelOrder(order.id, reason);
      setNotice("Đã ghi nhận yêu cầu hủy trong dữ liệu mẫu. Xem trạng thái hiện tại bên dưới.");
    } else if (confirmation === "reconcile") {
      if (!canReconcile) { setError("Đơn không còn đủ điều kiện gửi yêu cầu đối soát."); return; }
      requestReconciliation(order.id);
      setNotice("Đã ghi yêu cầu đối soát mẫu; chưa xác nhận khoản thu.");
    } else if (confirmation && confirmation === next) {
      advanceOrder(order.id, confirmation);
      setNotice("Đã cập nhật tiến trình trong dữ liệu mẫu.");
    } else {
      setError("Trạng thái đơn đã thay đổi. Vui lòng đóng hộp thoại và kiểm tra lại.");
      return;
    }
    setConfirmation(null);
  }

  return <div className="admin-order-stack">
    <section className="admin-card">
      <div className="admin-product-heading admin-order-detail-heading">
        <div><small>Đặt lúc {dateLabel(order.created_at)}</small><h2>{order.number}</h2><div className="admin-order-list-badges"><OrderStatusBadge status={order.status} /><PaymentBadge status={order.payment_status} cod={cod} /><span className="admin-order-method">{orderMethodLabel(order)}</span></div></div>
        <div className="admin-order-header-total"><small>Tổng thanh toán</small><strong>{formatVnd(order.total)}</strong></div>
      </div>
      <div className="admin-order-action-bar">
        <div className="admin-product-actions">
          {next && <button className="admin-button primary" onClick={() => open(next)}><AdminIcon name="check" size={16} /> {orderActionLabel(order, next)}</button>}
          {canCancel && <button className="admin-button danger-outline" onClick={() => open("cancel")}>Hủy đơn</button>}
          {canReconcile && <button className="admin-button" onClick={() => open("reconcile")}>Yêu cầu đối soát</button>}
          {!next && !canCancel && !canReconcile && <p className="admin-order-muted">Không có thao tác xử lý khả dụng ở trạng thái hiện tại.</p>}
        </div>
        {order.status === "PENDING_PAYMENT" && !cod && !needsReview && <p className="admin-order-muted">Stripe: hệ thống xác nhận đơn sau khi kiểm chứng khoản thu. Admin không xác nhận thanh toán thủ công.</p>}
        {cod && order.payment_status === "PENDING" && next && <p className="admin-order-muted">COD: thu tiền khi giao thành công; chưa tính vào tổng thu.</p>}
      </div>
      {notice && <div className="admin-callout success" role="status">{notice}</div>}
      {order.cancel_pending ? <div className="admin-callout warning"><AdminIcon name="clock" /> Yêu cầu hủy đang chờ đối soát. Đơn chưa được hủy.</div> : needsReview && <div className="admin-callout warning"><AdminIcon name="alert" /> Có giao dịch cần đối soát. Không tự xác nhận thu hoặc tiếp tục giao.</div>}
      {order.cancelReason && <p className="admin-order-muted">{order.cancel_pending ? "Lý do yêu cầu hủy" : "Lý do hủy"}: {order.cancelReason}{order.cancelRequestedAt && ` · ${dateLabel(order.cancelRequestedAt)}`}</p>}
    </section>

    <section className="admin-card">
      <div className="admin-product-section-title"><h3>Sản phẩm trong đơn</h3><p>Ảnh, biến thể và giá tại thời điểm đặt hàng.</p></div>
      <div className="admin-order-snapshot-lines">
        {order.items.map((item, index) => <article className="admin-order-snapshot-line" key={`${item.variant_id}-${index}`}>
          <ProductPicture src={item.image} alt={item.product_name} className="admin-order-photo" />
          <div className="admin-order-snapshot-name"><strong>{item.product_name}</strong><small>{[item.color, item.size].filter(Boolean).join(" / ") || "Phiên bản mặc định"}</small><small>Số lượng: {item.quantity}</small></div>
          <div className="admin-order-snapshot-price"><small>Đơn giá</small><span>{formatVnd(item.unit_price)}</span><small>Thành tiền</small><strong>{formatVnd(item.line_total)}</strong></div>
        </article>)}
        {!order.items.length && <p className="admin-order-muted">Không có dòng sản phẩm trong bản ghi mẫu.</p>}
      </div>
      <dl className="admin-order-totals-list">
        <div><dt>Tạm tính</dt><dd>{formatVnd(order.subtotal)}</dd></div>
        <div><dt>Phí giao hàng</dt><dd>{formatVnd(order.shipping_fee)}</dd></div>
        <div className="grand"><dt>Tổng thanh toán</dt><dd>{formatVnd(order.total)}</dd></div>
      </dl>
    </section>

    <section className="admin-card">
      <div className="admin-product-section-title"><h3>Thông tin người nhận &amp; giao hàng</h3></div>
      <dl className="admin-order-recipient">
        <div><dt>Người nhận</dt><dd>{order.recipient.full_name || "Chưa có thông tin"}</dd></div>
        <div><dt>Điện thoại</dt><dd>{order.recipient.phone || "Chưa có thông tin"}</dd></div>
        <div><dt>Email</dt><dd>{order.email || "Chưa có email snapshot"}</dd></div>
        <div className="full"><dt>Địa chỉ giao hàng</dt><dd>{address || "Chưa có thông tin"}</dd></div>
        <div className="full"><dt>Ghi chú</dt><dd>{order.shipping_address.note || "Không có"}</dd></div>
      </dl>
    </section>

    <section className="admin-card">
      <div className="admin-product-section-title"><h3>Tiến trình xử lý</h3><p>Mốc mới nhất ở trên · Giờ Việt Nam</p></div>
      {!history.length && <p className="admin-order-muted">Chưa có lịch sử trạng thái.</p>}
      <ol className="admin-order-timeline">
        {history.map((entry, index) => <li className={`admin-timeline-item${index === 0 ? " latest" : ""}`} key={`${entry.status}-${entry.at}-${index}`}>
          <span className="admin-timeline-dot" /><div><strong>{adminOrderStatusLabels[entry.status]}</strong><small>{dateLabel(entry.at)} · {entry.actor || "Chưa rõ người thực hiện"}</small><p>Lý do: {entry.reason || "Không ghi nhận"}</p></div>
        </li>)}
      </ol>
    </section>

    <section className="admin-card">
      <div className="admin-product-heading"><div className="admin-product-section-title"><h3>Thanh toán &amp; đối soát</h3><p>{orderMethodLabel(order)} · {payments.length} giao dịch ghi nhận</p></div><PaymentBadge status={order.payment_status} cod={cod} /></div>
      {order.paid_at && <p className="admin-order-muted">Thời điểm thu được ghi nhận: {dateLabel(order.paid_at)}</p>}
      {order.reconciliationRequested && <div className="admin-callout warning"><AdminIcon name="alert" /> Đã ghi nhận yêu cầu đối soát{order.reconciliationRequestedAt ? ` · ${dateLabel(order.reconciliationRequestedAt)}` : ""}. Chưa xác nhận kết quả đối soát.</div>}
      {!payments.length && <p className="admin-order-muted">{cod && order.payment_status === "PENDING" ? "Chưa có khoản thu COD." : "Chưa có lần thanh toán được ghi nhận."}</p>}
      <div className="admin-order-log-list">
        {payments.map((payment, index) => <article className="admin-order-log-entry" key={payment.id}>
          <div className="admin-order-log-head"><strong>{/^(PAY-\d+-\d+|COD-VA-[A-Z0-9]+)$/.test(payment.reference) ? payment.reference : `Giao dịch ${payments.length - index}`}</strong><PaymentBadge status={payment.status} cod={cod} /></div>
          <div className="admin-order-log-meta"><span>{dateLabel(payment.createdAt)}</span><strong>{formatVnd(payment.amount)}</strong></div>
        </article>)}
      </div>
      <p className="admin-order-muted">Kết quả từng giao dịch không đồng nghĩa với trạng thái thanh toán toàn đơn.</p>
    </section>

    <section className="admin-card">
      <div className="admin-product-section-title"><h3>Nhật ký email</h3><p>{emails.length} lần gửi · Chỉ ghi nhận dữ liệu mẫu; không gửi email thật.</p></div>
      {!emails.length && <p className="admin-order-muted">Chưa có nhật ký email.</p>}
      <div className="admin-order-log-list">{emails.map((email) => <article className="admin-order-log-entry" key={email.id}>
        <div className="admin-order-log-head"><strong>{email.recipient}</strong><StatusBadge value={email.status} /></div>
        <p className="admin-order-muted">{dateLabel(email.createdAt)} · {email.provider}</p>
        {canRetryOrderEmail(order, email.id) && <button className="admin-button small" onClick={() => {
          if (!window.confirm("Tạo một log gửi lại email mẫu? Không gửi email thật.")) return;
          keepSelected(); retryOrderEmail(order.id, email.id); setNotice("Đã tạo log gửi lại mẫu, không thay đổi thanh toán.");
        }}>Ghi nhận gửi lại</button>}
      </article>)}</div>
      <p className="admin-order-muted">Nhà cung cấp tiếp nhận không đảm bảo thư đã đến hộp thư.</p>
    </section>

    {confirmation && <Modal title={confirmation === "cancel" ? `Hủy đơn ${order.number}` : confirmation === "reconcile" ? "Yêu cầu đối soát" : orderActionLabel(order, confirmation)} onClose={() => setConfirmation(null)}>
      <form className="admin-form" onSubmit={submit}>
        <div className="admin-confirm-copy full">{confirmation === "cancel"
          ? "Chỉ mô phỏng hủy đơn chưa thu. Nếu giao dịch chưa rõ, đơn sẽ chờ đối soát và chưa được hủy."
          : confirmation === "reconcile"
            ? "Ghi nhận yêu cầu kiểm tra giao dịch mẫu; không xác nhận thu tiền, hủy hay hoàn tiền."
            : collectCod && confirmation === "COMPLETED"
              ? `Xác nhận đã giao thành công và thu đủ ${formatVnd(order.total)} bằng COD trong dữ liệu mẫu?`
              : `Chuyển đơn ${order.number} sang “${adminOrderStatusLabels[confirmation]}” trong dữ liệu mẫu?`}</div>
        {confirmation === "cancel" && <label className="admin-field full"><span>Lý do hủy *</span><textarea required rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Nhập lý do hủy đơn..." /></label>}
        {error && <p className="admin-form-error" role="alert">{error}</p>}
        <div className="admin-modal-actions"><button type="button" className="admin-button" onClick={() => setConfirmation(null)}>Quay lại</button><button type="submit" className={`admin-button ${confirmation === "cancel" ? "danger" : "primary"}`}>{confirmation === "cancel" ? "Xác nhận yêu cầu hủy" : "Xác nhận"}</button></div>
      </form>
    </Modal>}
  </div>;
}

export function OrdersPage() {
  const { orders } = useAdminStore();
  const navigate = useNavigate();
  const route = useParams()["*"] ?? "";
  const [filters, setFilters] = useState<OrderFilters>(emptyOrderFilters);
  const visible = filterAdminOrders(orders, filters);
  const selected = route ? orders.find((order) => order.id === route) : visible[0];

  useEffect(() => {
    if (window.matchMedia("(max-width: 1120px)").matches) window.scrollTo({ top: 0, behavior: "auto" });
  }, [route]);

  function changeFilter<K extends keyof OrderFilters>(key: K, value: OrderFilters[K]) {
    setFilters((previous) => ({ ...previous, [key]: value }));
    if (route) navigate(ordersPath);
  }
  const list = <div className="admin-card admin-product-list-card">
    <div className="admin-product-list-controls">
      <label className="admin-search-box"><AdminIcon name="search" size={16} /><input aria-label="Tìm đơn hàng" placeholder="Mã đơn, tên hoặc SĐT khách..." value={filters.query} onChange={(event) => changeFilter("query", event.target.value)} /></label>
      <div className="admin-order-quick-filters" role="group" aria-label="Lọc trạng thái đơn">{orderQuickFilters.map(([value, label]) => <button type="button" key={value} aria-pressed={filters.status === value} onClick={() => changeFilter("status", value)}>{label}</button>)}</div>
      <details className="admin-product-list-filters"><summary>Bộ lọc thanh toán và ngày đặt</summary>
        <div className="admin-form-grid">
          <label className="admin-field"><span>Phương thức</span><select value={filters.method} onChange={(event) => changeFilter("method", event.target.value as OrderFilters["method"])}><option value="all">Tất cả</option><option value="stripe">Stripe</option><option value="cod">COD</option></select></label>
          <label className="admin-field"><span>Trạng thái thanh toán</span><select value={filters.payment} onChange={(event) => changeFilter("payment", event.target.value as OrderFilters["payment"])}><option value="all">Tất cả</option>{Object.entries(adminPaymentStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label className="admin-field"><span>Từ ngày (giờ Việt Nam)</span><input type="date" value={filters.from} max={filters.to || undefined} onChange={(event) => changeFilter("from", event.target.value)} /></label>
          <label className="admin-field"><span>Đến ngày</span><input type="date" value={filters.to} min={filters.from || undefined} onChange={(event) => changeFilter("to", event.target.value)} /></label>
        </div>
        {filters.from && filters.to && filters.from > filters.to && <p className="admin-order-review-label" role="alert">Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.</p>}
      </details>
      <div className="admin-product-list-count"><span>{visible.length}/{orders.length} đơn hàng</span><button type="button" className="admin-text-link" onClick={() => { setFilters(emptyOrderFilters); navigate(ordersPath); }}>Xóa lọc</button></div>
    </div>
    <div className="admin-product-list-items">
      {visible.map((order) => <OrderListItem key={order.id} order={order} selected={selected?.id === order.id} onSelect={() => navigate(orderPath(order.id))} />)}
      {!visible.length && <EmptyState title="Không tìm thấy đơn hàng" description="Thử thay đổi bộ lọc hoặc từ khóa." />}
    </div>
  </div>;
  return <>
    <PageHeader eyebrow="QUẢN TRỊ / ĐƠN HÀNG" title="Quản lý đơn hàng" description="Theo dõi tiến trình, thanh toán và xử lý đơn tại chỗ." />
    <AdminMasterDetail list={list} listLabel="Danh sách đơn hàng" detailLabel="Chi tiết đơn hàng" detailOpen={Boolean(route)} detail={<>
      {route && <button type="button" className="admin-button admin-master-back" onClick={() => navigate(ordersPath)}><AdminIcon name="back" size={16} /> Danh sách đơn hàng</button>}
      {selected && !visible.some((order) => order.id === selected.id) && <p className="admin-callout warning">Đơn đang xem nằm ngoài bộ lọc hiện tại.</p>}
      {selected ? <OrderDetail key={selected.id} order={selected} keepSelected={() => { if (!route) navigate(orderPath(selected.id), { replace: true }); }} /> : <section className="admin-card"><EmptyState title={route ? "Không tìm thấy đơn hàng" : "Chưa có đơn để xem"} description={route ? "Đơn không tồn tại trong dữ liệu mẫu." : "Hãy thử thay đổi bộ lọc."} action={route ? <button className="admin-button" onClick={() => navigate(ordersPath)}>Quay lại danh sách</button> : undefined} /></section>}
    </>} />
  </>;
}
