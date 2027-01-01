import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, extractApiError } from "@veloaxis/api-client";
import { PageHeader } from "../../features/admin/components/AdminUI";
import { LiveError, LiveLoading, Section, errorMessage, useAdminAccessError } from "../../features/admin/components/AdminLiveUI";
import { Field } from "../../features/admin/catalog/adminCatalog";
import { read, type ReportFilters } from "../../features/admin/operations/operationsApi";
import { integerValue, reportRange, vietnamInput } from "../../features/admin/operations/operationsPolicy";
import { valueOf } from "../../features/admin/operations/OperationUI";
import { ReportView } from "../../features/admin/reports/ReportView";

function defaults():ReportFilters{
  const today=vietnamInput(new Date().toISOString()).slice(0,10);
  const dates=reportRange(today.slice(0,7)+"-01",today)!;
  return {...dates,group_by:"day",payment_mode:"TEST",threshold:3,top_n:10};
}
export function ReportsPage(){
  const [filters,setFilters]=useState<ReportFilters>(defaults);
  const [validation,setValidation]=useState("");
  const [failure,setFailure]=useState<unknown>(null);
  const [downloading,setDownloading]=useState(false);
  useAdminAccessError(failure);
  const summary=useQuery({staleTime:0,queryKey:["admin","summary",filters],queryFn:({signal})=>read(api.GET("/api/v1/admin/reports/summary",{params:{query:filters},signal}))});
  async function exportCsv(){
    if(downloading||!summary.isSuccess||summary.isFetching)return;
    // Use the exact filters displayed by the API response, excluding implicit defaults.
    const shown=summary.data.filters;
    const query={from:shown.from??filters.from,to:shown.to??filters.to,group_by:shown.group_by??filters.group_by,payment_mode:shown.payment_mode??filters.payment_mode,threshold:shown.threshold??filters.threshold,top_n:shown.top_n??filters.top_n};
    setDownloading(true);setFailure(null);
    try{
      const result=await api.GET("/api/v1/admin/reports/export",{params:{query},parseAs:"blob"});
      if(!result.response.ok||!(result.data instanceof Blob))throw extractApiError(result.error,result.response.status,"Không tải được CSV.");
      if(!result.response.headers.get("content-type")?.includes("text/csv"))throw new Error("Phản hồi không phải CSV.");
      const objectUrl=URL.createObjectURL(result.data);
      const link=document.createElement("a");
      link.href=objectUrl;link.download="veloaxis-"+query.payment_mode+"-"+query.from+"-"+query.to+".csv";document.body.append(link);link.click();link.remove();
      window.setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
    }catch(error){setFailure(error);}finally{setDownloading(false);}
  }
  function apply(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    const d=new FormData(e.currentTarget);
    const dates=reportRange(valueOf(d,"from"),valueOf(d,"to"));
    const threshold=integerValue(valueOf(d,"threshold"),1,2147483647),top_n=integerValue(valueOf(d,"top"),1,100);
    const group_by=valueOf(d,"group"),payment_mode=valueOf(d,"mode");
    if(!dates||threshold===null||top_n===null||!["day","month","year"].includes(group_by)||!["TEST","LIVE"].includes(payment_mode)){setValidation("Cần ngày hợp lệ, từ không sau đến, ngưỡng và Top N đúng giới hạn.");return;}
    setValidation("");
    setFilters({...dates,group_by:group_by as ReportFilters["group_by"],payment_mode:payment_mode as ReportFilters["payment_mode"],threshold,top_n});
  }
  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Báo cáo quản trị" description="Đối chiếu tiền đã thu, kết quả bán hàng, voucher và tồn kho theo dữ liệu máy chủ."/>
    <Section title="Bộ lọc báo cáo">
      <form className="ops-form" onSubmit={apply}>
        <div className="ops-grid">
          <Field label="Từ ngày (giờ Việt Nam)"><input name="from" type="date" defaultValue={filters.from??""} required/></Field>
          <Field label="Đến hết ngày (giờ Việt Nam)"><input name="to" type="date" defaultValue={filters.to?new Date(Date.parse(filters.to+"T00:00:00Z")-86400000).toISOString().slice(0,10):""} required/></Field>
          <Field label="Nhóm theo"><select name="group" defaultValue={filters.group_by}><option value="day">Ngày</option><option value="month">Tháng</option><option value="year">Năm</option></select></Field>
          <Field label="Chế độ tiền"><select name="mode" defaultValue={filters.payment_mode}><option value="TEST">TEST</option><option value="LIVE">LIVE</option></select></Field>
          <Field label="Ngưỡng tồn thấp"><input type="number" name="threshold" min={1} max={2147483647} step={1} defaultValue={filters.threshold} required/></Field>
          <Field label="Số dòng Top N"><input type="number" name="top" min={1} max={100} step={1} defaultValue={filters.top_n} required/></Field>
        </div>
        {validation&&<p role="alert">{validation}</p>}
        <div className="ops-actions">
          <button className="admin-button primary" type="submit">Áp dụng bộ lọc</button>
          <button className="admin-button" type="button" disabled={summary.isFetching} onClick={()=>void summary.refetch()}>Làm mới</button>
          <button className="admin-button" type="button" disabled={!summary.isSuccess||summary.isFetching||downloading} onClick={()=>void exportCsv()}>{downloading?"Đang tải CSV…":"Tải CSV của kết quả đang xem"}</button>
        </div>
        <p>Ngày cuối được tính trọn ngày. API nhận mốc kết thúc là ngày kế tiếp, không bao gồm mốc đó. Áp dụng bộ lọc trước khi tải CSV.</p>
      </form>
      {failure!=null&&<p role="alert">{errorMessage(failure)}</p>}
    </Section>
    {summary.isPending?<LiveLoading/>:summary.isError?<LiveError error={summary.error} retry={()=>void summary.refetch()}/>:<ReportView data={summary.data}/>}
  </div>;
}
