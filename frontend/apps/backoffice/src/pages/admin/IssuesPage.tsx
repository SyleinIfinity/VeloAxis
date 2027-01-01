import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { api, ApiError, mutationHeaders as headers } from "@veloaxis/api-client";
import { PageHeader, formatDate } from "../../features/admin/components/AdminUI";
import { AdminMasterDetail, useAdminList } from "../../features/admin/components/AdminMasterDetail";
import { Details, LiveError, LiveLoading, Section } from "../../features/admin/components/AdminLiveUI";
import { Field } from "../../features/admin/catalog/adminCatalog";
import { StaffName } from "../../features/admin/orders/OrderActions";
import { OperationDialog, OpsBadge, OpsSelect, OpsNotice, valueOf } from "../../features/admin/operations/OperationUI";
import { getIssues, read, type Issue } from "../../features/admin/operations/operationsApi";
import { issueNext, issueStatuses, sameIssueRevision } from "../../features/admin/operations/operationsPolicy";
import { OrderLink, VariantLink } from "../../features/admin/operations/RelatedRecords";

const actions={IN_REVIEW:"Tiếp nhận",RESOLVED:"Ghi kết quả",CLOSED:"Đóng phiếu"};
function IssueDetail({id}:{id:string}){
  const [params]=useSearchParams();
  const returnUrl="/admin/issues"+(params.size?"?"+params.toString():"");
  const detailUrl="/admin/issues/"+id+(params.size?"?"+params.toString():"");
  const [snapshot,setSnapshot]=useState<Issue>();
  const [notice,setNotice]=useState("");
  // No GET by id exists; read the full authorized list, then locate by exact id.
  const data=useQuery({queryKey:["admin","issues","all"],queryFn:({signal})=>getIssues(undefined,signal)});
  if(data.isPending)return <LiveLoading/>;
  if(data.isError)return <LiveError error={data.error} retry={()=>void data.refetch()}/>;
  const issue=data.data.find(it=>it.id===id);
  if(!issue)return <p role="alert">Không tìm thấy phiếu.</p>;
  const next=issueNext(issue.status);
  return <>
    <Link className="admin-button admin-live-back" to={returnUrl}>← Danh sách</Link>
    {notice&&<p className="admin-live-success" role="status">{notice}</p>}
    <Section title={issue.issue_code}>
      <OpsBadge value={issue.status} labels={issueStatuses}/>
      <Details entries={[
        ["Thời gian báo",formatDate(issue.created_at)],["Người báo",<StaffName id={issue.reported_by}/>],
        ["Đơn liên quan",issue.order_id?<OrderLink id={issue.order_id} backTo={detailUrl}/>:"—"],
        ["SKU liên quan",issue.variant_id?<VariantLink id={issue.variant_id} backTo={detailUrl}/>:"—"],
        ["Nội dung",issue.reason],["Người xử lý",issue.handled_by?<StaffName id={issue.handled_by}/>:"Chưa tiếp nhận"],
        ["Kết quả",issue.resolution||"Chưa ghi"],["Thời điểm kết quả/đóng",issue.closed_at?formatDate(issue.closed_at):"—"],
      ]}/>
      <OpsNotice>Đóng phiếu chỉ ghi kết quả xử lý, không tự hủy đơn, cộng tồn hay hoàn tiền. API hiện chưa có phiên bản; không chỉnh cùng phiếu ở nhiều tab.</OpsNotice>
      {next&&<button type="button" className="admin-button primary" disabled={data.isFetching} onClick={()=>setSnapshot(issue)}>{actions[next]}</button>}
    </Section>
    {snapshot&&issueNext(snapshot.status)&&<OperationDialog title={actions[issueNext(snapshot.status)!]} onClose={()=>setSnapshot(undefined)} label="Xác nhận" submit={async values=>{
      const latest=(await getIssues()).find(it=>it.id===id);
      const status=issueNext(snapshot.status);
      if(!latest||!status||!sameIssueRevision(snapshot,latest))throw new ApiError(409,"Phiếu đã thay đổi.");
      await read(api.PATCH("/api/v1/admin/issues/{issue_id}",{params:{path:{issue_id:id}},headers,body:{status,resolution:valueOf(values,"resolution")}}));
      setNotice("Đã ghi nhận "+issueStatuses[status]+".");
    }}>
      <p>{snapshot.issue_code} · {issueStatuses[snapshot.status]}</p>
      <Field label={snapshot.status==="OPEN"?"Nội dung tiếp nhận":"Kết quả/lý do"}><textarea name="resolution" required minLength={2} maxLength={500} defaultValue={snapshot.resolution??""}/></Field>
    </OperationDialog>}
  </>;
}
export function IssuesPage(){
  const {id}=useParams();
  const [params,setParams]=useSearchParams();
  const {state,update}=useAdminList("issues");
  const status=params.get("status")??"open";
  const single=status==="open"?"":status;
  const list=useQuery({queryKey:["admin","issues","list",status],queryFn:async({signal})=>{
    if(status==="open"||status==="unclosed"){
      const results=await Promise.all([getIssues("OPEN",signal),getIssues("IN_REVIEW",signal),...(status==="unclosed"?[getIssues("RESOLVED",signal)]:[])]);
      return results.flat().sort((a,b)=>Number(a.status!=="OPEN")-Number(b.status!=="OPEN")||Date.parse(b.created_at)-Date.parse(a.created_at));
    }
    return getIssues(single||undefined,signal);
  }});
  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Yêu cầu và sự cố" description="Tiếp nhận, xử lý nghiệp vụ, ghi kết quả và đóng phiếu."/>
    <AdminMasterDetail listLabel="Danh sách sự cố" detailLabel="Chi tiết sự cố" detailOpen={!!id} listReady={list.isSuccess} scroll={state.scroll} onScroll={scroll=>{if(scroll!==state.scroll)update({scroll});}}
      list={<>
        <OpsSelect label="Trạng thái" options={{open:"Việc đang mở",unclosed:"Tất cả chưa đóng",...issueStatuses}} value={status} onChange={value=>{setParams({status:value});update({scroll:0});}}/>
        {list.isPending?<LiveLoading/>:list.isError?<LiveError error={list.error} retry={()=>void list.refetch()}/>:<>
          <p>{list.data.length} yêu cầu</p>
          {!list.data.length&&<p>Không có yêu cầu phù hợp.</p>}
          <div className="admin-live-list-items">{list.data.map(row=><Link key={row.id} to={"/admin/issues/"+row.id+"?"+params.toString()} className={"admin-live-list-item"+(id===row.id?" selected":"")}>
            <div className="admin-live-row"><strong>{row.issue_code}</strong><OpsBadge value={row.status} labels={issueStatuses}/></div>
            <small>{formatDate(row.created_at)}</small><span className="ops-clamp">{row.reason}</span>
          </Link>)}</div>
        </>}
      </>}
      detail={id?<IssueDetail key={id} id={id}/>:<div className="admin-card admin-live-empty">Chọn một yêu cầu để xem và xử lý.</div>}
    />
  </div>;
}
