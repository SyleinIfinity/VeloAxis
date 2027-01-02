import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { api } from "@veloaxis/api-client";
import { PageHeader, formatDate } from "../../features/admin/components/AdminUI";
import { AdminMasterDetail, Pagination, useAdminList } from "../../features/admin/components/AdminMasterDetail";
import { LiveError, LiveLoading } from "../../features/admin/components/AdminLiveUI";
import { Field } from "../../features/admin/catalog/adminCatalog";
import { MailDetail } from "../../features/admin/operations/MailDetail";
import { OpsBadge, OpsSelect, pageSize } from "../../features/admin/operations/OperationUI";
import { read, type Delivery } from "../../features/admin/operations/operationsApi";
import { mailStatuses, vietnamDateTime, type MailStatus } from "../../features/admin/operations/operationsPolicy";

const basePath = "/admin/email-outbox";
const empty = { code: "", event: "", status: "", since: "", until: "" };
type Filters = typeof empty;

function readFilters(params: URLSearchParams): Filters {
  const status = params.get("status") ?? "";
  return {
    code: params.get("code") ?? "",
    event: params.get("event") ?? "",
    status: Object.prototype.hasOwnProperty.call(mailStatuses, status) ? status : "",
    since: params.get("since") ?? "",
    until: params.get("until") ?? "",
  };
}

function searchFor(filters: Filters, page = 1) {
  const next = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value.trim()) next.set(key, value.trim());
  }
  if (page > 1) next.set("page", String(page));
  return next.size ? "?" + next.toString() : "";
}

function timeRange(filters: Filters) {
  const since = vietnamDateTime(filters.since) ?? undefined;
  const until = vietnamDateTime(filters.until) ?? undefined;
  if ((filters.since && !since) || (filters.until && !until) || (since && until && since >= until)) return null;
  return { since, until };
}

function MailFilters({ applied, onApply }: { applied: Filters; onApply: (filters: Filters) => void }) {
  const [draft, setDraft] = useState(applied);
  const [error, setError] = useState(!timeRange(applied));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!timeRange(draft)) {
      setError(true);
      return;
    }
    const filters = { ...draft, code: draft.code.trim(), event: draft.event.trim() };
    setDraft(filters);
    setError(false);
    onApply(filters);
  }

  function clear() {
    setDraft(empty);
    setError(false);
    onApply(empty);
  }

  return <form className="ops-filter-form" onSubmit={submit}>
    <Field label="Mã nghiệp vụ liên quan">
      <input name="code" value={draft.code} onChange={e => setDraft({ ...draft, code: e.target.value })}
        maxLength={160} placeholder="Mã VA, PH…"/>
    </Field>
    <Field label="Loại sự kiện">
      <input name="event" value={draft.event} onChange={e => setDraft({ ...draft, event: e.target.value })}
        maxLength={40} placeholder="VOUCHER_GRANTED"/>
    </Field>
    <OpsSelect label="Trạng thái" options={mailStatuses} value={draft.status}
      onChange={status => setDraft({ ...draft, status })}/>
    <Field label="Từ (giờ Việt Nam)">
      <input type="datetime-local" name="since" value={draft.since} onChange={e => setDraft({ ...draft, since: e.target.value })}/>
    </Field>
    <Field label="Đến (không gồm mốc, giờ Việt Nam)">
      <input type="datetime-local" name="until" value={draft.until} onChange={e => setDraft({ ...draft, until: e.target.value })}/>
    </Field>
    {error && <p role="alert">Khoảng giờ Việt Nam không hợp lệ. Mốc kết thúc phải sau mốc bắt đầu.</p>}
    <button type="submit" className="admin-button primary">Áp dụng bộ lọc</button>
    <button type="button" className="admin-button" onClick={clear}>Bỏ lọc</button>
  </form>;
}

function MailRows({ items, selected, search }: { items: Delivery[]; selected?: string; search: string }) {
  if (!items.length) return <p>Không có thư phù hợp.</p>;
  return <div className="admin-live-list-items">
    {items.map(item => <Link key={item.id} to={basePath + "/" + item.id + search}
      className={"admin-live-list-item" + (selected === item.id ? " selected" : "")}>
      <strong>{item.event_type}</strong>
      <OpsBadge value={item.status} labels={mailStatuses}/>
      <small>{item.recipient} · {formatDate(item.created_at)}</small>
      <span>
        {item.order_id ? "Liên quan đơn hàng" : item.voucher_id ? "Liên quan voucher" : "Thư hệ thống"}
        {" · "}{item.attempt_count} lần thử
      </span>
    </Link>)}
  </div>;
}

export function EmailOutboxPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const applied = readFilters(params);
  const range = timeRange(applied);
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const search = searchFor(applied, page);
  const { state, update } = useAdminList("mail:" + search);
  const query = {
    status: (applied.status || undefined) as MailStatus | undefined,
    related_code: applied.code || undefined,
    event_type: applied.event || undefined,
    ...range, page, page_size: pageSize,
  };
  const list = useQuery({
    queryKey: ["admin", "email-outbox", query],
    enabled: !!range,
    // The mail worker may have changed these deliveries since the last lookup.
    staleTime: 0,
    queryFn: ({ signal }) => read(api.GET("/api/v1/admin/email-outbox", { params: { query }, signal })),
  });

  function openList(filters: Filters, nextPage = 1) {
    update({ scroll: 0 });
    const next = searchFor(filters, nextPage);
    if (!id && next === search && range) {
      if (!list.isFetching) void list.refetch();
      return;
    }
    navigate(basePath + next);
  }

  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Hàng đợi email" description="Tra cứu trạng thái thư và lịch sử các lần gửi."/>
    <AdminMasterDetail
      listLabel="Danh sách thư" detailLabel="Chi tiết thư" detailOpen={!!id}
      scroll={state.scroll} onScroll={scroll => update({ scroll })} listReady={list.isSuccess}
      list={<>
        <MailFilters key={searchFor(applied)} applied={applied} onApply={openList}/>
        {range && (list.isPending ? <LiveLoading/> : list.isError
          ? <LiveError error={list.error} retry={() => void list.refetch()}/>
          : <>
            <MailRows items={list.data.items} selected={id} search={search}/>
            <Pagination page={page} pageSize={pageSize} total={list.data.total}
              onPage={next => openList(applied, next)}/>
          </>)}
      </>}
      detail={id ? <>
        <Link className="admin-button admin-live-back" to={basePath + search}>← Danh sách email</Link>
        <MailDetail key={id} id={id} backTo={basePath + "/" + id + search}/>
      </> : <div className="admin-card admin-live-empty">Chọn thư để xem kết quả và lịch sử.</div>}
    />
  </div>;
}
