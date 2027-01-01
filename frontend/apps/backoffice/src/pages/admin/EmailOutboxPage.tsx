import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { api } from "@veloaxis/api-client";
import { PageHeader, formatDate } from "../../features/admin/components/AdminUI";
import { AdminMasterDetail, Pagination, useAdminList } from "../../features/admin/components/AdminMasterDetail";
import { LiveError, LiveLoading } from "../../features/admin/components/AdminLiveUI";
import { Field } from "../../features/admin/catalog/adminCatalog";
import { MailDetail } from "../../features/admin/operations/MailDetail";
import { OpsBadge, OpsSelect, pageSize } from "../../features/admin/operations/OperationUI";
import { read } from "../../features/admin/operations/operationsApi";
import { mailStatuses, vietnamDateTime, type MailStatus } from "../../features/admin/operations/operationsPolicy";
const validStatus=(value:string|null)=>value&&Object.prototype.hasOwnProperty.call(mailStatuses,value)?value as MailStatus:undefined;
export function EmailOutboxPage(){
  const {id}=useParams();
  const [params,setParams]=useSearchParams();
  const {state,update}=useAdminList("mail:"+params.toString());
  const [error,setError]=useState("");
  const status=validStatus(params.get("status"));
  const code=params.get("code")??"";
  const eventType=params.get("event")??"";
  const since=params.get("since")??"";
  const until=params.get("until")??"";
  const page=state.page;
  const list=useQuery({queryKey:["admin","email-outbox",status,code,eventType,since,until,page],queryFn:({signal})=>read(api.GET("/api/v1/admin/email-outbox",{params:{query:{status,related_code:code||undefined,event_type:eventType||undefined,since:vietnamDateTime(since)||undefined,until:vietnamDateTime(until)||undefined,page,page_size:pageSize}},signal}))});
  const url="/admin/email-outbox"+(params.size?"?"+params.toString():"");
  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Hàng đợi email" description="Theo dõi metadata gửi thư, tình trạng và các lần thử."/>
    <AdminMasterDetail listLabel="Danh sách thư" detailLabel="Chi tiết thư" detailOpen={!!id} scroll={state.scroll} onScroll={scroll=>{if(scroll!==state.scroll)update({scroll});}} listReady={list.isSuccess}
      list={<>
        <form key={params.toString()} className="ops-filter-form" onSubmit={e=>{
          e.preventDefault();
          const values=new FormData(e.currentTarget);
          const start=String(values.get("since")??""),end=String(values.get("until")??"");
          if((start&&!vietnamDateTime(start))||(end&&!vietnamDateTime(end))||(start&&end&&start>=end)){setError("Khoảng giờ Việt Nam không hợp lệ.");return;}
          setError("");
          const next=new URLSearchParams();
          for(const key of ["code","event","since","until"]) { const value=String(values.get(key)??"").trim();if(value)next.set(key,value); }
          if(status)next.set("status",status);
          setParams(next);update({page:1,scroll:0});
        }}>
          <Field label="Mã nghiệp vụ liên quan"><input name="code" defaultValue={code} maxLength={160} placeholder="Mã VA, PH…"/></Field>
          <Field label="Loại sự kiện (mã API)"><input name="event" defaultValue={eventType} maxLength={40} placeholder="VOUCHER_GRANTED"/></Field>
          <OpsSelect label="Trạng thái" options={mailStatuses} value={status??""} onChange={value=>{const next=new URLSearchParams(params);if(value)next.set("status",value);else next.delete("status");setParams(next);update({page:1,scroll:0});}}/>
          <Field label="Từ (giờ Việt Nam)"><input type="datetime-local" name="since" defaultValue={since}/></Field>
          <Field label="Đến (không gồm mốc, giờ Việt Nam)"><input type="datetime-local" name="until" defaultValue={until}/></Field>
          {error&&<p role="alert">{error}</p>}
          <button className="admin-button primary">Áp dụng bộ lọc</button>
          <button type="button" className="admin-button" onClick={()=>{setParams({});update({page:1,scroll:0});setError("");}}>Bỏ lọc</button>
        </form>
        {list.isPending?<LiveLoading/>:list.isError?<LiveError error={list.error} retry={()=>void list.refetch()}/>:<>
          {!list.data.items.length&&<p>Không có thư phù hợp.</p>}
          <div className="admin-live-list-items">{list.data.items.map(d=><Link className={"admin-live-list-item"+(id===d.id?" selected":"")} key={d.id} to={"/admin/email-outbox/"+d.id+(params.size?"?"+params.toString():"")}>
            <strong>{d.event_type}</strong><OpsBadge value={d.status} labels={mailStatuses}/><small>{d.recipient} · {formatDate(d.created_at)}</small><span>{d.order_id?"Liên quan đơn hàng":d.voucher_id?"Liên quan voucher":"Thư hệ thống"} · {d.attempt_count} lần thử</span>
          </Link>)}</div>
          <Pagination page={page} pageSize={pageSize} total={list.data.total} onPage={page=>update({page,scroll:0})}/>
        </>}
      </>}
      detail={id?<><Link className="admin-button admin-live-back" to={url}>← Danh sách email</Link><MailDetail key={id} id={id} backTo={"/admin/email-outbox/"+id+(params.size?"?"+params.toString():"")}/></>:<div className="admin-card admin-live-empty">Chọn thư để xem kết quả và lịch sử.</div>}
    />
  </div>;
}
