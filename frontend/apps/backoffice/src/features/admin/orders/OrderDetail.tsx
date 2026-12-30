import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@veloaxis/api-client";
import { ProductImage } from "@veloaxis/ui/ProductImage";
import { formatDate, formatVnd, StatusBadge } from "../components/AdminUI";
import { Details, LiveError, LiveLoading, Section, liveResult } from "../components/AdminLiveUI";
import { Pagination } from "../components/AdminMasterDetail";
import { canReconcile, orderPolicy, orderStatuses, type Order } from "./orderPolicy";
import { StaffName, type OrderAction } from "./OrderActions";

const eventLabels: Record<string, string> = {
  RETURN_REQUESTED: "Chờ nhận hàng hoàn", RETURN_RECEIVED: "Đã kiểm tra hàng hoàn", REDELIVERY: "Giao lại",
};
const actorLabels: Record<string, string> = { INTERNAL: "Nhân sự nội bộ", CUSTOMER: "Khách hàng", SYSTEM: "Hệ thống", PAYMENT: "Thanh toán" };
const emailLabels: Record<string, string> = {
  PENDING: "Chờ gửi", SENDING: "Đang gửi", PROVIDER_ACCEPTED: "Nhà cung cấp đã tiếp nhận",
  FAILED_PERMANENT: "Gửi thất bại", OUTCOME_UNKNOWN: "Chưa rõ kết quả", CANCELLED: "Đã hủy",
};
const emailTones: Record<string, string> = { PENDING: "neutral", SENDING: "info", PROVIDER_ACCEPTED: "success", FAILED_PERMANENT: "danger", OUTCOME_UNKNOWN: "warning", CANCELLED: "neutral" };
const refundLabels: Record<string, string> = { PENDING: "Chờ xử lý", REQUESTED: "Đã yêu cầu", PROCESSING: "Đang xử lý", SUCCEEDED: "Đã hoàn", REFUNDED: "Đã hoàn", FAILED: "Thất bại", REVIEW_REQUIRED: "Cần đối soát", OUTCOME_UNKNOWN: "Chưa rõ kết quả" };

function OrderEmails({ order }: { order: Order }) {
  const [page, setPage] = useState(1);
  const emails = useQuery({
    queryKey: ["admin", "order-emails", order.id, page],
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/email-outbox", {
      params: { query: { source_id: order.id, page, page_size: 10 } }, signal,
    }), "Không tải được lịch sử email."),
  });
  return <Section title="Email thông báo">
    <p className="admin-live-muted">Nhà cung cấp tiếp nhận thư không có nghĩa người nhận đã đọc thư.</p>
    {emails.isPending ? <LiveLoading /> : emails.isError ? <LiveError error={emails.error} retry={() => void emails.refetch()} /> : <>
      {emails.data.items.length === 0 && <p>Chưa có email thông báo.</p>}
      {emails.data.items.map(email => <div className="admin-live-record" key={email.id}>
        <div className="admin-live-row"><strong>{email.recipient}</strong><span className={`admin-badge ${emailTones[email.status] ?? "neutral"}`}>{emailLabels[email.status] ?? "Chưa xác định"}</span></div>
        <Details entries={[
          ["Tạo lúc", formatDate(email.created_at)], ["Số lần gửi", email.attempt_count],
          ["Tiếp nhận lúc", email.accepted_at ? formatDate(email.accepted_at) : "Chưa có"],
          ...(email.last_error_code ? [["Kết quả", "Có lỗi gửi thư; cần kiểm tra hàng đợi."] as [string, string]] : []),
        ]} />
      </div>)}
      <Pagination page={page} pageSize={10} total={emails.data.total} onPage={setPage} />
    </>}
  </Section>;
}

function ReturnEvidence({ order }: { order: Order }) {
  const receipt = order.history.find(event => event.event_kind === "RETURN_RECEIVED");
  if (!receipt) return null;
  const received = receipt.details?.received as Record<string, unknown> | undefined;
  const sellable = receipt.details?.sellable as Record<string, unknown> | undefined;
  return <Section title="Biên nhận hàng hoàn">
    {order.items.map(item => {
      const r = received?.[item.variant_id], s = sellable?.[item.variant_id];
      return <div className="admin-live-record" key={item.variant_id}>
        <strong>{item.sku}</strong>
        {typeof r === "number" && typeof s === "number" ? <Details entries={[
          ["Đã giao", item.quantity], ["Nhận lại", r], ["Bán được / nhập kho", s],
          ["Thiếu", item.quantity - r], ["Hỏng", r - s],
        ]} /> : <p>Chưa có số lượng chi tiết cho SKU này.</p>}
      </div>;
    })}
  </Section>;
}

export function OrderDetail({ order, disabled, onAction, backToCustomer }: {
  order: Order; disabled: boolean; onAction: (action: OrderAction) => void; backToCustomer?: string;
}) {
  const policy = orderPolicy(order);
  const actionButton = (label: string, action: OrderAction, primary = false) =>
    <button type="button" className={`admin-button${primary ? " primary" : ""}`} disabled={disabled} onClick={() => onAction(action)}>{label}</button>;
  return <>
    <section className="admin-card admin-live-section">
      <div className="admin-live-row">
        <div><h2 className="admin-live-code">{order.number}</h2><p className="admin-live-muted">{formatDate(order.created_at)}</p></div>
        <strong className="admin-live-total">{formatVnd(order.total)}</strong>
      </div>
      <div className="admin-live-badges"><StatusBadge value={order.status} /><StatusBadge value={order.payment_status} /><span className="admin-badge neutral">{order.payment_method === "cod" ? "COD" : "Stripe"}</span></div>
      {policy.review && <p className="admin-live-warning" role="alert">Thanh toán cần đối soát. Chưa thể tiếp tục giao hàng.</p>}
      {policy.returnPending && <p className="admin-live-warning">Chờ nhận hàng hoàn. Chưa nhập lại kho.</p>}
      {order.payment_method === "stripe" && !policy.paid && !policy.closed && !policy.review && <p className="admin-live-warning">Chưa có bằng chứng thu tiền Stripe hợp lệ. Chưa thể tiếp tục giao hàng.</p>}
      {policy.collect && <p className="admin-live-warning">Cần thu COD: {formatVnd(order.total)}.</p>}
      <Details entries={[["Người phụ trách", <StaffName id={order.assigned_staff_id} />], ["Thời điểm thu", order.paid_at ? formatDate(order.paid_at) : "Chưa ghi nhận"]]} />
      <div className="admin-live-actions">
        {policy.next && actionButton(orderStatuses[policy.next], { kind: "advance", next: policy.next }, true)}
        {policy.inspect && actionButton("Kiểm tra hàng hoàn", { kind: "inspect" }, true)}
        {policy.collect && actionButton("Xác nhận thu COD", { kind: "collect" }, !policy.next)}
        {policy.assign && actionButton("Phân công", { kind: "assign" })}
        {policy.cancel && actionButton("Yêu cầu hủy", { kind: "cancel" })}
        {policy.deliveryFailure && actionButton("Giao thất bại", { kind: "deliveryFailure" })}
      </div>
    </section>
    <Section title="Người nhận và địa chỉ lúc đặt">
      <Details entries={[
        ["Người nhận", order.recipient.full_name], ["Điện thoại", order.recipient.phone], ["Email", order.email],
        ["Địa chỉ", [order.shipping_address.street_address, order.shipping_address.ward_name, order.shipping_address.province_name].filter(Boolean).join(", ")],
        ["Ghi chú giao hàng", order.shipping_address.note || "Không có"],
      ]} />
      <Link className="admin-button" to={backToCustomer ?? `/admin/customers/${order.customer_id}`} state={{ fromOrder: order.id }}>Hồ sơ khách hàng</Link>
    </Section>
    <Section title="Sản phẩm đã đặt">
      {order.items.map(item => <div className="admin-live-order-line" key={item.variant_id}>
        <ProductImage src={item.image} alt={item.product_name} className="admin-live-order-image" />
        <div><strong>{item.product_name}</strong><p>{item.sku} {item.color && `· ${item.color}`} {item.size && `· ${item.size}`}</p>
          <p>{item.quantity} × {formatVnd(item.unit_price)} {item.unit_list_price !== item.unit_price && <del>{formatVnd(item.unit_list_price)}</del>}</p></div>
        <strong className="numeric">{formatVnd(item.line_total)}</strong>
      </div>)}
      <dl className="admin-live-money">
        <div><dt>Tạm tính</dt><dd>{formatVnd(order.subtotal)}</dd></div>
        <div><dt>Giảm voucher{typeof order.voucher_snapshot?.code === "string" ? ` (${order.voucher_snapshot.code})` : ""}</dt><dd>−{formatVnd(order.discount_amount ?? 0)}</dd></div>
        <div><dt>Phí giao hàng</dt><dd>{formatVnd(order.shipping_fee)}</dd></div>
        <div><dt>Tổng đã chốt</dt><dd>{formatVnd(order.total)}</dd></div>
      </dl>
    </Section>
    <ReturnEvidence order={order} />
    <Section title="Lịch sử xử lý">
      {order.history.length === 0 && <p>Chưa có lịch sử xử lý.</p>}
      {order.history.map((event, index) => <article className="admin-live-record" key={`${event.at}-${index}`}>
        <div className="admin-live-row"><strong>{eventLabels[event.event_kind ?? ""] ?? orderStatuses[event.status]}</strong><small>{formatDate(event.at)}</small></div>
        <p>{actorLabels[event.actor_type] ?? "Tác nhân chưa xác định"}{event.internal_account_id && <> · <StaffName id={event.internal_account_id} /></>}</p>
        {event.reason && <p>Lý do: {event.reason}</p>}
        {event.internal_note && <p className="admin-live-note">Nội bộ: {event.internal_note}</p>}
      </article>)}
      <p className="admin-live-muted">Lịch sử phân công chi tiết chưa có trong phản hồi đơn hàng.</p>
    </Section>
    <Section title="Các lần thanh toán">
      {!order.payments.length && <p>Chưa ghi nhận giao dịch.</p>}
      {order.payments.map(payment => <article className="admin-live-record" key={payment.id}>
        <div className="admin-live-row"><strong>{payment.transaction_code}</strong><StatusBadge value={payment.status} /></div>
        <Details entries={[
          ["Phương thức", payment.provider === "COD" ? "COD" : "Stripe"], ["Chế độ", payment.payment_mode],
          ["Thời điểm tạo", formatDate(payment.created_at)], ["Số tiền cần thu", formatVnd(payment.expected_amount)],
          ["Đã thu", payment.paid_amount != null ? formatVnd(payment.paid_amount) : "Chưa ghi nhận"],
          ["Thời điểm thu", payment.paid_at ? formatDate(payment.paid_at) : "Chưa ghi nhận"],
        ]} />
        {payment.review_required && <p className="admin-live-warning">Giao dịch cần đối soát. Kiểm tra kết quả từ Stripe trước khi tiếp tục.</p>}
        {canReconcile(payment) && actionButton("Đối soát giao dịch", { kind: "reconcile", payment })}
      </article>)}
    </Section>
    <Section title="Hoàn tiền">
      {!order.refunds?.length && <p>Chưa ghi nhận hoàn tiền.</p>}
      {order.refunds?.map((refund, index) => <article key={index} className="admin-live-record">
        <strong>{formatVnd(refund.amount)} · {refundLabels[refund.status] ?? "Trạng thái cần kiểm tra"}</strong><p>{refund.reason}</p>
        <p>Giao dịch: {order.payments.find(p => p.id === refund.payment_id)?.transaction_code ?? "Chưa có mã giao dịch"}</p>
        {refund.history.map((event, eventIndex) => <div key={eventIndex} className="admin-live-note">
          <strong>{typeof event.status === "string" ? refundLabels[event.status] ?? "Cần kiểm tra" : "Chưa xác định"}</strong>
          {typeof event.at === "string" && Number.isFinite(Date.parse(event.at)) && <p>{formatDate(event.at)}</p>}
          {typeof event.actor === "string" && <p>Tác nhân: <StaffName id={event.actor} /></p>}
        </div>)}
      </article>)}
      <p className="admin-live-muted">Thao tác hoàn tiền sẽ được mở sau khi tích hợp Payment Function được xác minh.</p>
    </Section>
    <OrderEmails order={order} />
  </>;
}
