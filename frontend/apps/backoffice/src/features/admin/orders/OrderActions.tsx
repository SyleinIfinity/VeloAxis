import { useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError, mutationHeaders as headers } from "@veloaxis/api-client";
import { ConfirmDialog, LiveError, LiveLoading, errorMessage, useAdminAccessError, liveResult } from "../components/AdminLiveUI";
import { Pagination, useDebouncedSearch } from "../components/AdminMasterDetail";
import { formatVnd } from "../components/AdminUI";
import { useInternalAuth } from "../../auth/InternalAuthContext";
import { orderStatuses, validReturn, type Order, type Payment } from "./orderPolicy";

export type OrderAction =
  | { kind: "assign" }
  | { kind: "advance"; next: "PREPARING" | "SHIPPING" | "COMPLETED" }
  | { kind: "cancel" }
  | { kind: "collect" }
  | { kind: "deliveryFailure" }
  | { kind: "inspect" }
  | { kind: "reconcile"; payment: Payment };

export type StaffChoice = { id: string; label: string };
const titles: Record<OrderAction["kind"], string> = {
  assign: "Phân công nhân viên", advance: "Cập nhật tiến độ", cancel: "Yêu cầu hủy đơn",
  collect: "Xác nhận thu COD", deliveryFailure: "Giao hàng không thành công",
  inspect: "Kiểm tra hàng nhận lại", reconcile: "Đối soát thanh toán",
};

export function StaffName({ id }: { id: string | null }) {
  const { internalUser } = useInternalAuth();
  const own = !!id && internalUser?.id === id;
  const staff = useQuery({
    queryKey: ["admin", "staff-detail", id],
    enabled: !!id && !own,
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/staff/{staff_id}", {
      params: { path: { staff_id: id! } }, signal,
    }), "Không tải được nhân viên phụ trách."),
  });
  useAdminAccessError(staff.error);
  if (!id) return <span>Chưa phân công</span>;
  if (own) return <span>{internalUser.employee_code} · {internalUser.full_name || internalUser.username}</span>;
  if (staff.isPending) return <span>Đang tải nhân viên…</span>;
  if (staff.isError) return <span>Không tra được nhân viên · <button type="button" className="admin-text-link" onClick={() => void staff.refetch()}>Thử lại</button></span>;
  return <span>{staff.data.employee_code} · {staff.data.full_name || staff.data.username}</span>;
}

export function StaffPicker({ choice, onChoose, disabled }: { choice: StaffChoice | null; onChoose: (choice: StaffChoice | null) => void; disabled: boolean }) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const search = useDebouncedSearch(q);
  const staff = useQuery({
    queryKey: ["admin", "staff-picker", search, page],
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/staff", {
      params: { query: { q: search, status: "ACTIVE", page, page_size: 10 } }, signal,
    }), "Không tải được danh sách nhân viên."),
  });
  return <div className="admin-live-picker">
    <label htmlFor="staff-search">Tìm nhân viên đang hoạt động</label>
    <input id="staff-search" value={q} onChange={event => { setQ(event.target.value); setPage(1); }} placeholder="Tên, mã NV, email…" disabled={disabled} />
    <button type="button" className="admin-button" disabled={disabled} onClick={() => onChoose(null)} aria-pressed={!choice}>Không phân công</button>
    {search !== q.trim() || staff.isPending ? <LiveLoading label="Đang tìm nhân viên…" /> : staff.isError ?
      <LiveError error={staff.error} retry={() => void staff.refetch()} /> :
      <>
        <div className="admin-live-options" aria-label="Nhân viên phù hợp">
          {staff.data.items.filter(st => st.role === "STAFF" && st.status === "ACTIVE").map(st => {
            const label = `${st.employee_code} · ${st.full_name || st.username}`;
            return <button type="button" key={st.id} aria-pressed={choice?.id === st.id} disabled={disabled} className="admin-live-option" onClick={() => onChoose({ id: st.id, label })}>{label}</button>;
          })}
          {!staff.data.items.length && <p>Không tìm thấy nhân viên phù hợp.</p>}
        </div>
        <Pagination page={page} pageSize={10} total={staff.data.total} onPage={setPage} disabled={disabled} />
      </>}
    <p>Người mới: <strong>{choice?.label ?? "Chưa phân công"}</strong></p>
  </div>;
}

function vietnamTime(value: string) {
  if (!value) return undefined;
  // The visible field is explicitly Vietnam civil time, not the browser's timezone.
  const date = new Date(`${value}:00+07:00`);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export function OrderActionDialog({ order, action, onClose, onRefresh }: {
  order: Order; action: OrderAction; onClose: () => void;
  onRefresh: (message: string, failed?: boolean) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [choice, setChoice] = useState<StaffChoice | null>(order.assigned_staff_id ? {
    id: order.assigned_staff_id, label: "Nhân viên hiện tại",
  } : null);
  const [amount, setAmount] = useState("");
  const [paidAt, setPaidAt] = useState("");
  const [failure, setFailure] = useState<"REDELIVER" | "RETURN">("REDELIVER");
  const [quantities, setQuantities] = useState<Record<string, { received: string; sellable: string }>>({});
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [error, setError] = useState<unknown>(null);
  useAdminAccessError(error);
  const { setInternalUser, refreshInternalUser } = useInternalAuth();

  const needsReason = ["assign", "advance", "cancel", "deliveryFailure", "inspect"].includes(action.kind);
  const usesNote = ["advance", "cancel", "deliveryFailure", "inspect"].includes(action.kind);
  const validInspection = order.items.length > 0 && order.items.every(line => {
    const value = quantities[line.variant_id];
    return value && validReturn(line.quantity, value.received, value.sellable);
  });
  const validPaidAt = !paidAt || (!!vietnamTime(paidAt) && Date.parse(vietnamTime(paidAt)!) >= Date.parse(order.created_at) && Date.parse(vietnamTime(paidAt)!) <= Date.now());
  const valid = (!needsReason || !!reason.trim()) &&
    (action.kind !== "assign" || (choice?.id ?? null) !== order.assigned_staff_id) &&
    (action.kind !== "collect" || (amount.trim() !== "" && Number(amount) === order.total && validPaidAt)) &&
    (action.kind !== "inspect" || validInspection);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current || !valid) return;
    sending.current = true;
    setBusy(true);
    setError(null);
    const params = { path: { order_id: order.id } };
    const body = { reason: reason.trim(), internal_note: note.trim() || null };
    let message = "Đã gửi yêu cầu. Dữ liệu bên dưới được đọc lại từ máy chủ.";
    try {
      switch (action.kind) {
        case "assign":
          liveResult(await api.PATCH("/api/v1/admin/orders/{order_id}/assignment", {
            params, headers, body: { staff_id: choice?.id ?? null, version: order.version, reason: body.reason },
          }), "Không phân công được đơn.");
          break;
        case "advance":
          liveResult(await api.POST("/api/v1/admin/orders/{order_id}/transitions", {
            params, headers, body: { ...body, version: order.version, to_status: action.next },
          }), "Không cập nhật được tiến độ.");
          break;
        case "cancel": {
          const result = liveResult(await api.POST("/api/v1/admin/orders/{order_id}/cancel", {
            params, headers, body,
          }), "Không thể yêu cầu hủy.");
          message = result.status === "CANCELLED" ? "Đơn đã được hủy." : "Chưa xác nhận hủy. Kiểm tra trạng thái và thanh toán mới nhất.";
          break;
        }
        case "collect":
          liveResult(await api.POST("/api/v1/admin/orders/{order_id}/cod-confirmation", {
            params, headers, body: { paid_amount: Number(amount), paid_at: vietnamTime(paidAt) },
          }), "Không thể xác nhận khoản thu COD.");
          break;
        case "deliveryFailure":
          liveResult(await api.POST("/api/v1/admin/orders/{order_id}/delivery-failures", {
            params, headers, body: { ...body, action: failure, version: order.version },
          }), "Không ghi được sự cố giao hàng.");
          break;
        case "inspect":
          liveResult(await api.POST("/api/v1/admin/orders/{order_id}/return-inspection", {
            params, headers, body: { ...body, version: order.version,
              received: Object.fromEntries(order.items.map(line => [line.variant_id, Number(quantities[line.variant_id].received)])),
              sellable: Object.fromEntries(order.items.map(line => [line.variant_id, Number(quantities[line.variant_id].sellable)])),
            },
          }), "Không ghi được biên nhận hàng hoàn.");
          break;
        case "reconcile":
          liveResult(await api.POST("/api/v1/admin/payments/{payment_id}/reconcile", {
            params: { path: { payment_id: action.payment.id }, query: {
              session_id: action.payment.session_id ?? undefined, intent_id: action.payment.intent_id ?? undefined,
            } }, headers,
          }), "Không đối soát được giao dịch.");
          message = "Đã yêu cầu đối soát. Kết quả thanh toán do máy chủ xác nhận.";
          break;
      }
      await onRefresh(message);
    } catch (err) {
      setError(err);
      if (err instanceof ApiError && err.status === 401) { setInternalUser(null); return; }
      if (err instanceof ApiError && err.status === 403) void refreshInternalUser();
      // Never resend a possibly committed mutation. Refetch and require a new confirmation.
      if (!(err instanceof ApiError) || err.status >= 500 || [401, 403, 404, 409].includes(err.status)) {
        await onRefresh(errorMessage(err), true);
      }
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  return <ConfirmDialog title={titles[action.kind]} busy={busy} onClose={onClose}>
    <form className="admin-live-form" onSubmit={event => void submit(event)}>
      <p>Đơn <strong>{order.number}</strong> · {formatVnd(order.total)}</p>
      {action.kind === "assign" && <>
        <p>Người hiện tại: <strong><StaffName id={order.assigned_staff_id} /></strong></p>
        <StaffPicker choice={choice} onChoose={setChoice} disabled={busy} />
      </>}
      {action.kind === "advance" && <p>Chuyển từ <strong>{orderStatuses[order.status]}</strong> sang <strong>{orderStatuses[action.next]}</strong>. Có thể phát sinh thông báo và biến động kho theo nghiệp vụ.</p>}
      {action.kind === "cancel" && <p className="admin-live-warning">Chỉ hủy khi máy chủ xác nhận chưa thu và đủ điều kiện. Nếu chưa rõ kết quả thanh toán, đơn cần đối soát.</p>}
      {action.kind === "collect" && <>
        <p>Chỉ xác nhận sau khi đã nhận đủ tiền thực tế. Khoản thu này không tự đánh dấu giao xong.</p>
        <label>Số tiền thực nhận (VND)<input required type="number" min={1} step={1} value={amount} onChange={e => setAmount(e.target.value)} disabled={busy} /></label>
        {amount !== "" && Number(amount) !== order.total && <p role="alert">Số tiền phải bằng {formatVnd(order.total)}.</p>}
        <label>Thời điểm thu (giờ Việt Nam, tùy chọn)<input type="datetime-local" value={paidAt} onChange={e => setPaidAt(e.target.value)} disabled={busy} /></label>
        {!validPaidAt && <p role="alert">Thời điểm thu phải từ lúc đặt đến hiện tại.</p>}
      </>}
      {action.kind === "deliveryFailure" && <>
        <label>Hướng xử lý<select value={failure} onChange={e => setFailure(e.target.value === "RETURN" ? "RETURN" : "REDELIVER")} disabled={busy}>
          <option value="REDELIVER">Giao lại</option><option value="RETURN">Chờ nhận hàng hoàn</option>
        </select></label>
        <p>{failure === "RETURN" ? "Không được hoàn tất giao hoặc thu COD khi đang chờ hoàn. Chưa nhập lại kho." : "Đơn vẫn đang giao, chưa nhập kho."}</p>
      </>}
      {action.kind === "inspect" && <>
        <p className="admin-live-warning">Chốt một lần, kể cả khi thiếu hàng. Chỉ hàng bán được sẽ được nhập kho.</p>
        {order.items.map(line => {
          const values = quantities[line.variant_id] ?? { received: "", sellable: "" };
          const ok = validReturn(line.quantity, values.received, values.sellable);
          return <fieldset className="admin-live-return-line" key={line.variant_id}>
            <legend>{line.sku} · Đã giao {line.quantity}</legend>
            <label>Nhận lại {line.sku}<input required type="number" min={0} max={line.quantity} step={1} value={values.received} disabled={busy} onChange={e => setQuantities(prev => ({ ...prev, [line.variant_id]: { ...values, received: e.target.value } }))} /></label>
            <label>Bán được {line.sku}<input required type="number" min={0} max={line.quantity} step={1} value={values.sellable} disabled={busy} onChange={e => setQuantities(prev => ({ ...prev, [line.variant_id]: { ...values, sellable: e.target.value } }))} /></label>
            {ok ? <p>Thiếu {line.quantity - Number(values.received)} · Hỏng {Number(values.received) - Number(values.sellable)} · Nhập kho {Number(values.sellable)}</p> : <p>0 ≤ bán được ≤ nhận lại ≤ đã giao.</p>}
          </fieldset>;
        })}
      </>}
      {action.kind === "reconcile" && <p>Kiểm tra giao dịch <strong>{action.payment.transaction_code}</strong>. Không tự đánh dấu đã thu hoặc hoàn tiền.</p>}
      {needsReason && <label>Lý do{usesNote ? " (khách có thể đọc)" : ""}<textarea required maxLength={255} value={reason} onChange={e => setReason(e.target.value)} disabled={busy} /></label>}
      {usesNote && <label>Ghi chú nội bộ (tùy chọn)<textarea maxLength={255} value={note} onChange={e => setNote(e.target.value)} disabled={busy} /></label>}
      {!!error && <p role="alert" className="admin-live-warning">{errorMessage(error)}</p>}
      <div className="admin-live-actions">
        <button type="button" className="admin-button" disabled={busy} onClick={onClose}>Hủy bỏ</button>
        <button type="submit" className="admin-button primary" disabled={busy || !valid}>{busy ? "Đang gửi…" : "Xác nhận"}</button>
      </div>
    </form>
  </ConfirmDialog>;
}
