import { useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError, mutationHeaders as headers } from "@veloaxis/api-client";
import { useInternalAuth } from "../../features/auth/InternalAuthContext";
import type { components } from "@veloaxis/api-client/schema";
import { AdminMasterDetail, Pagination, useAdminList, useDebouncedSearch } from "../../features/admin/components/AdminMasterDetail";
import { ConfirmDialog, Details, errorMessage, LiveError, LiveLoading, Section, useAdminAccessError, liveResult } from "../../features/admin/components/AdminLiveUI";
import { PageHeader, StatusBadge, formatDate, formatVnd } from "../../features/admin/components/AdminUI";

type Customer = components["schemas"]["AdminCustomerDTO"];
const labels: Record<Customer["status"], string> = { ACTIVE: "Đang hoạt động", SUSPENDED: "Đã khóa", REVOKED: "Đã thu hồi" };
const tones: Record<Customer["status"], string> = { ACTIVE: "success", SUSPENDED: "warning", REVOKED: "danger" };
const pageSize = 20;

function CustomerBadge({ status }: { status: Customer["status"] }) {
  return <span className={`admin-badge ${tones[status]}`}><i />{labels[status]}</span>;
}

function CustomerAction({ customer, onClose, onRefresh }: {
  customer: Customer; onClose: () => void; onRefresh: (text: string, failed?: boolean) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const sending = useRef(false);
  const locking = customer.status === "ACTIVE";
  useAdminAccessError(error);
  const { setInternalUser, refreshInternalUser } = useInternalAuth();
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (sending.current || reason.trim().length < 2 || customer.status === "REVOKED") return;
    sending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      liveResult(await api.PATCH("/api/v1/admin/customers/{customer_id}", {
        params: { path: { customer_id: customer.id } }, headers,
        body: { status: locking ? "SUSPENDED" : "ACTIVE", version: customer.version, reason: reason.trim() },
      }), "Không cập nhật được tài khoản khách.");
      await onRefresh(locking ? "Đã khóa tài khoản khách." : "Đã mở khóa tài khoản khách.");
    } catch (err) {
      setError(err);
      if (err instanceof ApiError && err.status === 401) { setInternalUser(null); return; }
      if (err instanceof ApiError && err.status === 403) void refreshInternalUser();
      if (!(err instanceof ApiError) || err.status >= 500 || [401, 403, 404, 409].includes(err.status)) await onRefresh(errorMessage(err), true);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }
  return <ConfirmDialog title={locking ? "Khóa tài khoản khách" : "Mở khóa tài khoản khách"} busy={busy} onClose={onClose}>
    <form className="admin-live-form" onSubmit={event => void submit(event)}>
      <p><strong>{customer.customer_code}</strong> · {customer.full_name ?? customer.username ?? "Chưa có tên"}</p>
      <p>{locking ? "Khách không thể tiếp tục sử dụng phiên đăng nhập hiện tại. Lịch sử mua được giữ nguyên." : "Khách có thể đăng nhập lại. Lịch sử mua được giữ nguyên."}</p>
      <label>Lý do<textarea required minLength={2} maxLength={255} value={reason} disabled={busy} onChange={e => setReason(e.target.value)} /></label>
      {!!error && <p role="alert" className="admin-live-warning">{errorMessage(error)}</p>}
      <div className="admin-live-actions"><button type="button" className="admin-button" disabled={busy} onClick={onClose}>Hủy bỏ</button>
        <button type="submit" className={`admin-button ${locking ? "danger" : "primary"}`} disabled={busy || reason.trim().length < 2}>{busy ? "Đang gửi…" : "Xác nhận"}</button></div>
    </form>
  </ConfirmDialog>;
}

function CustomerOrders({ id }: { id: string }) {
  const { state, update } = useAdminList(`customer-orders:${id}`);
  const history = useQuery({
    queryKey: ["admin", "customers", "orders", id, state.page],
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/customers/{customer_id}/orders", {
      params: { path: { customer_id: id }, query: { page: state.page, page_size: pageSize } }, signal,
    }), "Không tải được lịch sử mua."),
  });
  return <Section title="Lịch sử mua">
    {history.isPending ? <LiveLoading /> : history.isError ? <LiveError error={history.error} retry={() => void history.refetch()} /> : <>
      {!history.data.items.length && <p>Chưa có đơn hàng.</p>}
      {history.data.items.map(order => <Link key={order.id} className="admin-live-list-item" to={`/admin/orders/${order.id}`} state={{ fromCustomer: `/admin/customers/${id}` }}>
        <div className="admin-live-row"><strong>{order.number}</strong><strong>{formatVnd(order.total)}</strong></div>
        <div className="admin-live-row"><small>{formatDate(order.created_at)}</small><span>Mở đơn →</span></div>
        <div className="admin-live-badges"><StatusBadge value={order.status} /><StatusBadge value={order.payment_status} /></div>
      </Link>)}
      <Pagination page={state.page} total={history.data.total} pageSize={pageSize} onPage={page => update({ page })} />
    </>}
  </Section>;
}

function CustomerDetail({ id, fromOrder }: { id: string; fromOrder?: string }) {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Customer>();
  const [notice, setNotice] = useState<{ text: string; failed: boolean }>();
  const detail = useQuery({
    queryKey: ["admin", "customers", "detail", id],
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/customers/{customer_id}", {
      params: { path: { customer_id: id } }, signal,
    }), "Không tải được hồ sơ khách."),
    staleTime: 0,
  });
  async function refresh(text: string, failed = false) {
    setSelected(undefined);
    setNotice({ text, failed });
    await Promise.all([detail.refetch({ cancelRefetch: true }), qc.invalidateQueries({ queryKey: ["admin", "customers", "list"] }), qc.invalidateQueries({ queryKey: ["admin", "customers", "orders", id] })]);
  }
  return <>
    <div className="admin-live-detail-nav"><Link className="admin-button admin-live-back" to="/admin/customers">← Danh sách</Link>
      {fromOrder && <Link className="admin-button" to={`/admin/orders/${fromOrder}`}>← Đơn hàng</Link>}
      {notice && <p role={notice.failed ? "alert" : "status"} className={notice.failed ? "admin-live-warning" : "admin-live-success"}>{notice.text}</p>}
    </div>
    {detail.isPending ? <LiveLoading /> : detail.isError ? <LiveError error={detail.error} retry={() => void detail.refetch()} /> : <>
      <section className="admin-card admin-live-section">
        <div className="admin-live-row"><div><h2>{detail.data.full_name ?? detail.data.username ?? "Khách hàng"}</h2><p>{detail.data.customer_code}</p></div><CustomerBadge status={detail.data.status} /></div>
        <Details entries={[
          ["Tên đăng nhập", detail.data.username ?? "Chưa có"], ["Email", detail.data.email ?? "Chưa có"],
          ["Xác minh email", detail.data.email_verified ? "Đã xác minh" : "Chưa xác minh"],
          ["Điện thoại", detail.data.phone ?? "Chưa có"], ["Ngày tạo", formatDate(detail.data.created_at)],
          ["Đăng nhập cuối", detail.data.last_login_at ? formatDate(detail.data.last_login_at) : "Chưa có"],
        ]} />
        {detail.data.status !== "REVOKED" && <button type="button" className={`admin-button ${detail.data.status === "ACTIVE" ? "danger-outline" : "primary"}`} disabled={detail.isFetching} onClick={() => setSelected(detail.data)}>{detail.data.status === "ACTIVE" ? "Khóa tài khoản" : "Mở khóa tài khoản"}</button>}
      </section>
      <CustomerOrders id={id} />
    </>}
    {selected && !detail.isError && <CustomerAction customer={selected} onClose={() => setSelected(undefined)} onRefresh={refresh} />}
  </>;
}

export function CustomersPage() {
  const { id } = useParams();
  const location = useLocation();
  const rawOrder = (location.state as { fromOrder?: unknown } | null)?.fromOrder;
  const fromOrder = typeof rawOrder === "string" && /^[a-zA-Z0-9-]+$/.test(rawOrder) ? rawOrder : undefined;
  const { state, update } = useAdminList("customers");
  const search = useDebouncedSearch(state.q);
  const list = useQuery({
    queryKey: ["admin", "customers", "list", search, state.status, state.page],
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/customers", {
      params: { query: { q: search, status: (state.status || undefined) as Customer["status"] | undefined, page: state.page, page_size: pageSize } }, signal,
    }), "Không tải được danh sách khách."),
  });
  const ready = search === state.q.trim() && !list.isPending && !list.isError;
  return <div className="backoffice-page-stack admin-live-page">
    <PageHeader title="Khách hàng" description="Tra cứu hồ sơ, lịch sử mua và trạng thái tài khoản." />
    <AdminMasterDetail detailOpen={!!id} listLabel="Danh sách khách hàng" detailLabel="Hồ sơ khách hàng" scroll={state.scroll} onScroll={value => { if (value !== state.scroll) update({ scroll: value }); }} listReady={ready}
      list={<>
        <div className="admin-live-filters"><label>Tìm khách hàng<input value={state.q} onChange={e => update({ q: e.target.value, page: 1, scroll: 0 })} placeholder="Mã khách, tên, email, điện thoại…" /></label>
          <label>Trạng thái tài khoản<select value={state.status} onChange={e => update({ status: e.target.value, page: 1, scroll: 0 })}><option value="">Tất cả trạng thái</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        </div>
        {!ready && !list.isError ? <LiveLoading /> : list.isError ? <LiveError error={list.error} retry={() => void list.refetch()} /> : list.data ? <>
          <div className="admin-live-list-items">
            {!list.data.items.length && <p className="admin-live-empty">{state.q || state.status ? "Không có khách khớp bộ lọc." : "Chưa có khách hàng."}</p>}
            {list.data.items.map(customer => <Link key={customer.id} to={`/admin/customers/${customer.id}`} className={`admin-live-list-item${id === customer.id ? " selected" : ""}`} aria-current={id === customer.id ? "page" : undefined}>
              <div className="admin-live-row"><strong>{customer.customer_code}</strong><CustomerBadge status={customer.status} /></div>
              <strong>{customer.full_name ?? customer.username ?? "Khách hàng"}</strong><p>{customer.email ?? customer.phone ?? "Chưa có liên hệ"}</p>
            </Link>)}
          </div>
          <Pagination page={state.page} pageSize={pageSize} total={list.data.total} onPage={page => update({ page, scroll: 0 })} />
        </> : null}
      </>}
      detail={id ? <CustomerDetail key={id} id={id} fromOrder={fromOrder} /> : <div className="admin-card admin-live-empty"><h2>Chọn khách hàng</h2><p>Hồ sơ và lịch sử mua sẽ hiện tại đây.</p></div>}
    />
  </div>;
}
