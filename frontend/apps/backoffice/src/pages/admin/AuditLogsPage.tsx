import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "@veloaxis/api-client";
import { PageHeader, formatDate } from "../../features/admin/components/AdminUI";
import { LiveError, LiveLoading, Section } from "../../features/admin/components/AdminLiveUI";
import { StaffName } from "../../features/admin/orders/OrderActions";
import { CustomerLink } from "../../features/admin/operations/RelatedRecords";
import { OpsTable } from "../../features/admin/operations/OperationUI";
import { read, type Schema } from "../../features/admin/operations/operationsApi";
import { safeAuditChanges } from "../../features/admin/operations/operationsPolicy";
import { useInternalAuth } from "../../features/auth/InternalAuthContext";
import { Field } from "../../features/admin/catalog/adminCatalog";

function Actor({row}:{row:Schema["AuditLogDTO"]}){
  const {internalUser}=useInternalAuth();
  if(row.actor_type==="INTERNAL"&&row.internal_account_id)return <>{row.actor_role??"Nội bộ"} · {row.actor_role==="STAFF"||row.internal_account_id===internalUser?.id?<StaffName id={row.internal_account_id}/>:"Chưa có mã tác nhân qua API"}</>;
  if(row.actor_type==="CUSTOMER"&&row.customer_id)return <>Khách · <CustomerLink id={row.customer_id}/></>;
  return <>{row.actor_type} · {row.actor_role??"Hệ thống"}</>;
}
const routes:Record<string,string>={ORDER:"/admin/orders/",INTERNAL_ACCOUNT:"/admin/staff/",CUSTOMER:"/admin/customers/",OPERATIONAL_ISSUE:"/admin/issues/",VOUCHER_PROGRAM:"/admin/vouchers/programs/",VOUCHER_RELEASE:"/admin/vouchers/releases/",EMAIL_OUTBOX:"/admin/email-outbox/",STOCKTAKE:"/admin/inventory/stocktakes/",PRODUCT:"/admin/products/"};
function Target({row}:{row:Schema["AuditLogDTO"]}){
  const path=row.entity_type==="INTERNAL_ACCOUNT"&&!row.action.startsWith("STAFF_")?undefined:routes[row.entity_type];
  // IDs are used only to route to an authorized resource; never render raw identifiers.
  if(path&&/^[a-zA-Z0-9-]{1,120}$/.test(row.entity_id))return <Link to={path+encodeURIComponent(row.entity_id)}>{row.entity_type} · Mở bản ghi</Link>;
  return <span>{row.entity_type}</span>;
}
export function AuditLogsPage(){
  const [limit,setLimit]=useState(50);
  const logs=useQuery({queryKey:["admin","audit",limit],queryFn:({signal})=>read(api.GET("/api/v1/admin/audit-logs",{params:{query:{limit}},signal}))});
  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Nhật ký quản trị" description="Chỉ đọc các thao tác gần nhất do máy chủ trả về."/>
    <Section title="Nhật ký gần nhất">
      <div className="ops-actions">
        <Field label="Số mục gần nhất"><select value={limit} onChange={e=>setLimit(Number(e.target.value))}>{[20,50,100,200].map(n=><option key={n} value={n}>{n}</option>)}</select></Field>
        <button className="admin-button" type="button" disabled={logs.isFetching} onClick={()=>void logs.refetch()}>Làm mới</button>
      </div>
      <p>Chưa có bộ lọc toàn bộ lịch sử hoặc phân trang API. Chỉ hiển thị các trường nghiệp vụ an toàn; ẩn nội dung lý do tự do, JSON thô, thông tin xác thực và nội dung thư.</p>
      {logs.isPending?<LiveLoading/>:logs.isError?<LiveError error={logs.error} retry={()=>void logs.refetch()}/>:<>
        <p>{logs.data.length} mục được trả về (giới hạn {limit})</p>
        {!logs.data.length?<p>Chưa có mục nhật ký.</p>:<OpsTable headers={["Thời điểm","Tác nhân","Hành động","Đối tượng","Thay đổi được phép"]}>{logs.data.map(row=>{
          const fields=safeAuditChanges(row.changes);
          return <tr key={row.id}><td>{formatDate(row.created_at)}</td><td><Actor row={row}/></td><td>{row.action}</td><td><Target row={row}/></td><td>{fields.length?<ul className="ops-compact-list">{fields.map(([label,value],i)=><li key={i}>{label}: {value}</li>)}</ul>:"Không có trường tóm tắt được phép"}</td></tr>;
        })}</OpsTable>}
      </>}
    </Section>
  </div>;
}
