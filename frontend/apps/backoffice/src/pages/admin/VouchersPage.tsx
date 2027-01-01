import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router";
import { api } from "@veloaxis/api-client";
import { PageHeader, formatDate } from "../../features/admin/components/AdminUI";
import { AdminMasterDetail, Pagination, useAdminList, useDebouncedSearch } from "../../features/admin/components/AdminMasterDetail";
import { LiveError, LiveLoading } from "../../features/admin/components/AdminLiveUI";
import { Field } from "../../features/admin/catalog/adminCatalog";
import { OpsBadge, OpsSelect, pageSize } from "../../features/admin/operations/OperationUI";
import { read, type Release } from "../../features/admin/operations/operationsApi";
import { releaseStatuses, type ReleaseStatus } from "../../features/admin/operations/operationsPolicy";
import { ProgramWorkspace, ruleText } from "../../features/admin/vouchers/ProgramEditor";
import { ReleaseWorkspace, channels } from "../../features/admin/vouchers/ReleaseEditor";
function ProgramList(){
  const {state,update}=useAdminList("voucher-programs");
  const q=useDebouncedSearch(state.q);
  const list=useQuery({queryKey:["admin","voucher-programs",q,state.status,state.page],queryFn:({signal})=>read(api.GET("/api/v1/admin/voucher-programs",{params:{query:{q,archived:state.status?state.status==="archived":undefined,page:state.page,page_size:pageSize}},signal}))});
  const {id}=useParams();
  return <AdminMasterDetail listLabel="Chương trình" detailLabel="Chi tiết chương trình" detailOpen={!!id} listReady={list.isSuccess&&q===state.q.trim()} scroll={state.scroll} onScroll={scroll=>{if(scroll!==state.scroll)update({scroll});}}
    list={<>
      <Link className="admin-button primary" to="/admin/vouchers/programs/new">Tạo chương trình</Link>
      <Field label="Tên hoặc mã KM"><input type="search" value={state.q} onChange={e=>update({q:e.target.value,page:1,scroll:0})}/></Field>
      <OpsSelect label="Trạng thái" options={{active:"Chưa lưu trữ",archived:"Đã lưu trữ"}} value={state.status} onChange={status=>update({status,page:1,scroll:0})}/>
      {list.isError?<LiveError error={list.error} retry={()=>void list.refetch()}/>:list.isPending||q!==state.q.trim()?<LiveLoading/>:<>
        {!list.data.items.length&&<p>Không có chương trình phù hợp.</p>}
        <div className="admin-live-list-items">{list.data.items.map(p=><Link key={p.id} className={"admin-live-list-item"+(id===p.id?" selected":"")} to={"/admin/vouchers/programs/"+p.id}><strong>{p.program_code} · {p.name}</strong><small>{ruleText(p)}</small><span>{p.archived_at?"Đã lưu trữ":"Có thể tạo đợt"}</span></Link>)}</div>
        <Pagination page={state.page} pageSize={pageSize} total={list.data.total} onPage={page=>update({page,scroll:0})}/>
      </>}
    </>}
    detail={id?<ProgramWorkspace id={id} key={id}/>:<div className="admin-card admin-live-empty">Chọn chương trình hoặc tạo chương trình mới.</div>}/>;
}
function ReleaseList(){
  const {id}=useParams();
  const [params,setParams]=useSearchParams();
  const program=params.get("program");
  const {state,update}=useAdminList("voucher-releases:"+ (program??"all"));
  const [channel,setChannel]=useState("");
  const list=useQuery({queryKey:["admin","voucher-releases",program,state.status,channel,state.page],queryFn:({signal})=>read(api.GET("/api/v1/admin/voucher-releases",{params:{query:{program_id:program||undefined,status:(state.status||undefined) as ReleaseStatus|undefined,channel:(channel||undefined) as Release["channel"]|undefined,page:state.page,page_size:pageSize}},signal}))});
  return <AdminMasterDetail listLabel="Đợt phát hành" detailLabel="Chi tiết đợt" detailOpen={!!id} listReady={list.isSuccess} scroll={state.scroll} onScroll={scroll=>{if(scroll!==state.scroll)update({scroll});}}
    list={<>
      <Link className="admin-button" to="/admin/vouchers">Chọn chương trình để tạo đợt</Link>
      {program&&id!=="new"&&<button type="button" className="admin-button" onClick={()=>setParams({tab:"releases"})}>Bỏ lọc theo chương trình</button>}
      <OpsSelect label="Trạng thái" options={releaseStatuses} value={state.status} onChange={status=>update({status,page:1,scroll:0})}/>
      <OpsSelect label="Kênh" options={channels} value={channel} onChange={value=>{setChannel(value);update({page:1,scroll:0});}}/>
      {list.isPending?<LiveLoading/>:list.isError?<LiveError error={list.error} retry={()=>void list.refetch()}/>:<>
        {!list.data.items.length&&<p>Không có đợt phù hợp.</p>}
        <div className="admin-live-list-items">{list.data.items.map(r=><Link key={r.id} className={"admin-live-list-item"+(id===r.id?" selected":"")} to={"/admin/vouchers/releases/"+r.id+(program?"?program="+encodeURIComponent(program):"")}><strong>{r.release_code} · {r.title}</strong><OpsBadge value={r.status} labels={releaseStatuses}/><small>{channels[r.channel]} · {r.issued_count}/{r.quota} lượt</small><span>{formatDate(r.starts_at)} – {formatDate(r.ends_at)}</span></Link>)}</div>
        <Pagination page={state.page} pageSize={pageSize} total={list.data.total} onPage={page=>update({page,scroll:0})}/>
      </>}
    </>}
    detail={id?<ReleaseWorkspace key={id} id={id}/>:<div className="admin-card admin-live-empty">Chọn đợt phát hành để theo dõi, phân công hoặc thay đổi trạng thái.</div>}/>;
}
export function VouchersPage({detailType}:{detailType?:"programs"|"releases"}){
  const [params]=useSearchParams();
  const tab=detailType??(params.get("tab")==="releases"?"releases":"programs");
  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Khuyến mãi" description="Soạn chương trình, quản lý lịch và đợt phát hành."/>
    <nav className="catalog-tabs" aria-label="Khuyến mãi">
      <Link aria-current={tab==="programs"?"page":undefined} className={"admin-button "+(tab==="programs"?"primary":"")} to="/admin/vouchers">Chương trình</Link>
      <Link aria-current={tab==="releases"?"page":undefined} className={"admin-button "+(tab==="releases"?"primary":"")} to="/admin/vouchers?tab=releases">Đợt phát hành</Link>
    </nav>
    {tab==="programs"?<ProgramList/>:<ReleaseList/>}
  </div>;
}
