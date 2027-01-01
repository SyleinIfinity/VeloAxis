import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { api } from "@veloaxis/api-client";
import { PageHeader, StatusBadge, formatDate, formatVnd } from "../../features/admin/components/AdminUI";
import { AdminMasterDetail, Pagination, useAdminList, useDebouncedSearch } from "../../features/admin/components/AdminMasterDetail";
import { LiveError, LiveLoading, liveResult } from "../../features/admin/components/AdminLiveUI";
import { OrderActionDialog, type OrderAction } from "../../features/admin/orders/OrderActions";
import { OrderDetail } from "../../features/admin/orders/OrderDetail";
import { orderPolicy, orderStatuses, type Order, type OrderStatus } from "../../features/admin/orders/orderPolicy";

const pageSize = 20;

function OrderWorkspace({ id, backToCustomer, backToInventory, backToOperations }: { id: string; backToCustomer?: string; backToInventory?:string; backToOperations?:string }) {
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<{ action: OrderAction; order: Order }>();
  const [notice, setNotice] = useState<{ text: string; failed: boolean }>();
  const detail = useQuery({
    queryKey: ["admin", "orders", "detail", id],
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/orders/{order_id}", {
      params: { path: { order_id: id } }, signal,
    }), "Không tải được chi tiết đơn."),
    staleTime: 0,
  });
  async function refresh(text: string, failed = false) {
    setNotice({ text, failed });
    setDialog(undefined);
    // Reads must complete before opening another write, especially after an ambiguous result.
    await Promise.all([
      detail.refetch({ cancelRefetch: true }),
      qc.invalidateQueries({ queryKey: ["admin", "orders", "list"] }),
      qc.invalidateQueries({ queryKey: ["admin", "order-emails", id] }),
      qc.invalidateQueries({ queryKey: ["admin", "customers"] }),
      qc.invalidateQueries({ queryKey: ["admin", "summary"] }),
      qc.invalidateQueries({ queryKey: ["admin", "queue"] }),
      qc.invalidateQueries({ queryKey: ["admin", "email-outbox"] }),
      qc.invalidateQueries({ queryKey: ["admin", "audit"] }),
      qc.invalidateQueries({ queryKey: ["admin-catalog"] }),
      qc.invalidateQueries({ queryKey: ["admin-inventory"] }),
    ]);
  }
  return <>
    <div className="admin-live-detail-nav">
      <Link className="admin-button admin-live-back" to="/admin/orders">← Danh sách</Link>
      {backToCustomer && <Link className="admin-button" to={backToCustomer}>← Hồ sơ khách</Link>}
      {backToInventory && <Link className="admin-button" to={backToInventory}>← Kho hàng</Link>}
      {backToOperations && <Link className="admin-button" to={backToOperations}>← Quay lại nghiệp vụ</Link>}
      {notice && <p role={notice.failed ? "alert" : "status"} className={notice.failed ? "admin-live-warning" : "admin-live-success"}>{notice.text}</p>}
    </div>
    {detail.isPending ? <LiveLoading label="Đang tải chi tiết đơn…" /> : detail.isError ?
      <LiveError error={detail.error} retry={() => void detail.refetch()} /> :
      <OrderDetail order={detail.data} disabled={detail.isFetching} backToCustomer={backToCustomer} onAction={action => setDialog({ action, order: detail.data })} />}
    {dialog && !detail.isError && <OrderActionDialog order={dialog.order} action={dialog.action} onClose={() => setDialog(undefined)} onRefresh={refresh} />}
  </>;
}

export function OrdersPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const fromCustomer = (location.state as { fromCustomer?: unknown } | null)?.fromCustomer;
  const backToCustomer = typeof fromCustomer === "string" && /^\/admin\/customers\/[a-zA-Z0-9-]+$/.test(fromCustomer) ? fromCustomer : undefined;
  const { state, update } = useAdminList("orders");
  const navState=location.state as {fromInventory?:unknown;searchOrder?:unknown;fromOperations?:unknown}|null;
  const backToOperations=typeof navState?.fromOperations==="string" && /^\/admin\/(?:issues|email-outbox|vouchers\/releases)\/[a-zA-Z0-9-]+(?:\?[^#]*)?$/.test(navState.fromOperations)?navState.fromOperations:undefined;
  const backToInventory=typeof navState?.fromInventory==="string" && /^\/admin\/inventory(?:\?[^#]*)?$/.test(navState.fromInventory)?navState.fromInventory:undefined;
  useEffect(()=>{
    if(typeof navState?.searchOrder==="string"&&/^VA-[0-9]{6,19}$/i.test(navState.searchOrder)){
      update({q:navState.searchOrder,status:"",page:1,scroll:0});
      navigate(location.pathname+location.search,{replace:true,state:null});
    }
  },[navState,update,navigate,location.pathname,location.search]);
  useEffect(()=>{
    const params=new URLSearchParams(location.search);
    const status=params.get("status");
    if(status!==null){
      if(status==="ALL" || Object.prototype.hasOwnProperty.call(orderStatuses,status))update({q:"",status:status==="ALL"?"":status,page:1,scroll:0});
      params.delete("status");
      navigate(location.pathname+(params.size?"?"+params.toString():""),{replace:true,state:location.state});
    }
  },[location.search,location.pathname,location.state,navigate,update]);
  const search = useDebouncedSearch(state.q);
  const list = useQuery({
    queryKey: ["admin", "orders", "list", search, state.status, state.page],
    queryFn: async ({ signal }) => liveResult(await api.GET("/api/v1/admin/orders", {
      params: { query: { q: search, status: (state.status || undefined) as OrderStatus | undefined, page: state.page, page_size: pageSize } }, signal,
    }), "Không tải được danh sách đơn."),
  });
  const ready = search === state.q.trim() && !list.isPending && !list.isError;
  return <div className="backoffice-page-stack admin-live-page">
    <PageHeader title="Đơn hàng" description="Tra cứu, phân công và theo dõi giao hàng, thanh toán." />
    <AdminMasterDetail detailOpen={!!id} listLabel="Danh sách đơn hàng" detailLabel="Chi tiết đơn hàng"
      scroll={state.scroll} onScroll={value => { if (value !== state.scroll) update({ scroll: value }); }} listReady={ready}
      list={<>
        <div className="admin-live-filters">
          <label>Tìm đơn hàng<input value={state.q} onChange={e => update({ q: e.target.value, page: 1, scroll: 0 })} placeholder="Mã VA, tên khách, điện thoại, SKU…" /></label>
          <label>Trạng thái đơn<select value={state.status} onChange={e => update({ status: e.target.value, page: 1, scroll: 0 })}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(orderStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
        {!ready && !list.isError ? <LiveLoading label="Đang tìm đơn hàng…" /> : list.isError ?
          <LiveError error={list.error} retry={() => void list.refetch()} /> : list.data ? <>
          <div className="admin-live-list-items">
            {!list.data.items.length && <p className="admin-live-empty">{state.q || state.status ? "Không có đơn khớp bộ lọc." : "Chưa có đơn hàng."}</p>}
            {list.data.items.map(order => <Link key={order.id} className={`admin-live-list-item${id === order.id ? " selected" : ""}`} to={`/admin/orders/${order.id}`} aria-current={id === order.id ? "page" : undefined}>
              <div className="admin-live-row"><strong>{order.number}</strong><small>{formatDate(order.created_at)}</small></div>
              <div className="admin-live-row"><span>{order.recipient.full_name}</span><strong>{formatVnd(order.total)}</strong></div>
              <div className="admin-live-badges"><StatusBadge value={order.status} /><StatusBadge value={order.payment_status} /><span className="admin-badge neutral">{order.payment_method === "cod" ? "COD" : "Stripe"}</span></div>
              {orderPolicy(order).review && <span className="danger-text">Cần đối soát</span>}
              {order.status === "COMPLETED" && order.payment_method === "cod" && !orderPolicy(order).paid && <span className="danger-text">COD cần kiểm tra khoản thu</span>}
              {orderPolicy(order).returnPending && <span className="danger-text">Chờ nhận hàng hoàn</span>}
            </Link>)}
          </div>
          <Pagination page={state.page} pageSize={pageSize} total={list.data.total} onPage={page => update({ page, scroll: 0 })} />
        </> : null}
      </>}
      detail={id ? <OrderWorkspace key={id} id={id} backToCustomer={backToCustomer} backToInventory={backToInventory} backToOperations={backToOperations} /> : <div className="admin-card admin-live-empty">
        <h2>Chọn đơn hàng cần xử lý</h2><p>Chi tiết, thanh toán và các thao tác phù hợp sẽ hiện tại đây.</p>
        {backToCustomer && <button type="button" className="admin-button" onClick={() => navigate(backToCustomer)}>Quay lại hồ sơ khách</button>}
      </div>}
    />
  </div>;
}
