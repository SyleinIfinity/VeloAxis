import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { api, ApiError, mutationHeaders as headers } from "@veloaxis/api-client";
import { PageHeader, formatDate } from "../../features/admin/components/AdminUI";
import { AdminMasterDetail, Pagination, useAdminList, useDebouncedSearch } from "../../features/admin/components/AdminMasterDetail";
import { Details, LiveError, LiveLoading, Section } from "../../features/admin/components/AdminLiveUI";
import { Field } from "../../features/admin/catalog/adminCatalog";
import { OperationDialog, OpsBadge, OpsNotice, OpsSelect, pageSize, valueOf } from "../../features/admin/operations/OperationUI";
import { getStaff, read, type Staff } from "../../features/admin/operations/operationsApi";
import { staffStatuses, staffTransitions } from "../../features/admin/operations/operationsPolicy";

const invitationLabels = { PENDING:"Liên kết chờ kích hoạt", EXPIRED:"Liên kết hết hạn", ACTIVATED:"Đã kích hoạt", REVOKED:"Đã thu hồi" };
const transitionLabels = { ACTIVE:"Mở khóa", SUSPENDED:"Tạm khóa", REVOKED:"Thu hồi" };
type Action = "ACTIVE"|"SUSPENDED"|"REVOKED"|"invite";

function StaffDetail({id, onNotice}:{id:string;onNotice:(text:string)=>void}){
  const detail=useQuery({queryKey:["admin","staff-detail",id],queryFn:({signal})=>getStaff(id,signal)});
  const [action,setAction]=useState<{kind:Action;staff:Staff}>();
  if(detail.isPending)return <LiveLoading/>;
  if(detail.isError)return <LiveError error={detail.error} retry={()=>void detail.refetch()}/>;
  const st=detail.data;
  return <>
    <Link className="admin-button admin-live-back" to="/admin/staff">← Danh sách</Link>
    <Section title={st.full_name}>
      <OpsBadge value={st.status} labels={staffStatuses}/>
      <Details entries={[
        ["Mã nhân viên",st.employee_code],["Tên đăng nhập",st.username],
        ["Email công việc",st.email],["Số điện thoại",st.phone||"Chưa có"],
        ["Ngày tạo",formatDate(st.created_at)],["Lời mời",st.invitation_status?invitationLabels[st.invitation_status]:"Chưa có dữ liệu"],
        ["Hạn lời mời",st.invitation_expires_at?formatDate(st.invitation_expires_at):"—"],
      ]}/>
      {st.status==="INVITED"&&<OpsNotice>Tài khoản đã được tạo nhưng chưa kích hoạt. Trạng thái liên kết không xác nhận Gmail đã nhận thư. Nếu thư lỗi, gửi lại lời mời cho tài khoản này, không tạo nhân viên lần nữa.</OpsNotice>}
      <p>Nhóm hạ tầng cấp quyền truy cập IAP riêng. Trước khi khóa hoặc thu hồi tài khoản, hãy kiểm tra và bàn giao các việc còn mở.</p>
      <div className="ops-actions">
        {st.status==="INVITED"&&<button className="admin-button primary" disabled={detail.isFetching} onClick={()=>setAction({kind:"invite",staff:st})}>Gửi lại lời mời</button>}
        {staffTransitions(st.status).map(next=><button key={next} className="admin-button" disabled={detail.isFetching} onClick={()=>setAction({kind:next,staff:st})}>{transitionLabels[next]}</button>)}
      </div>
    </Section>
    {action&&<OperationDialog title={action.kind==="invite"?"Gửi lại lời mời":transitionLabels[action.kind]} onClose={()=>setAction(undefined)} label="Xác nhận" submit={async values=>{
      const before=action.staff;
      if(action.kind==="invite"){
        const latest=await getStaff(id);
        if(latest.status!=="INVITED"||latest.version!==before.version||latest.invitation_expires_at!==before.invitation_expires_at||latest.invitation_status!==before.invitation_status)throw new ApiError(409,"Lời mời đã thay đổi.");
        await read(api.POST("/api/v1/admin/staff/{staff_id}/invitations",{params:{path:{staff_id:id}},headers}));
        onNotice("Đã yêu cầu cấp lời mời mới; liên kết cũ hết hiệu lực. Kiểm tra thư trong hàng đợi.");
      }else{
        await read(api.PATCH("/api/v1/admin/staff/{staff_id}",{params:{path:{staff_id:id}},headers,body:{status:action.kind,version:before.version,reason:valueOf(values,"reason")}}));
        onNotice("Đã cập nhật nhân viên. Kiểm tra và giao lại đơn/đợt còn mở.");
      }
    }}>
      <p><strong>{action.staff.employee_code} · {action.staff.full_name}</strong></p>
      {action.kind==="invite"?<OpsNotice>Liên kết kích hoạt cũ sẽ hết hiệu lực. Gửi lại cho đúng tài khoản, không tạo thêm nhân viên.</OpsNotice>:<>
        <p>{action.kind==="ACTIVE"?"Cho phép nhân viên đăng nhập lại. Phiên cũ không tự khôi phục.":"Phiên đăng nhập sẽ bị thu hồi; các đơn hàng và đợt voucher còn mở cần được giao lại."}</p>
        {action.kind==="REVOKED"&&<OpsNotice>Thu hồi là thao tác cuối cùng, không thể mở lại tài khoản này.</OpsNotice>}
        <Field label="Lý do"><textarea name="reason" required minLength={2} maxLength={255}/></Field>
      </>}
    </OperationDialog>}
  </>;
}

export function StaffPage(){
  const {id}=useParams();
  const navigate=useNavigate();
  const {state,update}=useAdminList("operations-staff");
  const [params,setParams]=useSearchParams();
  useEffect(()=>{
    const search=params.get("q");
    if(search!==null){update({q:search,status:"",page:1,scroll:0});const next=new URLSearchParams(params);next.delete("q");setParams(next,{replace:true});}
  },[params,setParams,update]);
  const q=useDebouncedSearch(state.q);
  const [invite,setInvite]=useState(false);
  const [notice,setNotice]=useState("");
  const list=useQuery({queryKey:["admin","staff-list",q,state.status,state.page],queryFn:({signal})=>read(api.GET("/api/v1/admin/staff",{params:{query:{q,status:state.status||undefined,page:state.page,page_size:pageSize}},signal}))});
  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Nhân viên" description="Tra cứu tài khoản và quản lý lời mời, quyền làm việc." action={<button className="admin-button primary" onClick={()=>setInvite(true)}>Mời nhân viên</button>}/>
    {notice&&<p role="status" className="admin-live-success">{notice}</p>}
    <AdminMasterDetail listLabel="Danh sách nhân viên" detailLabel="Hồ sơ nhân viên" detailOpen={!!id} listReady={list.isSuccess&&q===state.q.trim()} scroll={state.scroll} onScroll={scroll=>{if(scroll!==state.scroll)update({scroll});}}
      list={<>
        <Field label="Tìm mã NV, tên, email"><input type="search" value={state.q} onChange={e=>update({q:e.target.value,page:1,scroll:0})}/></Field>
        <OpsSelect label="Trạng thái" options={staffStatuses} value={state.status} onChange={status=>update({status,page:1,scroll:0})}/>
        {list.isError?<LiveError error={list.error} retry={()=>void list.refetch()}/>:list.isPending||q!==state.q.trim()?<LiveLoading/>:<>
          <div className="admin-live-list-items">{!list.data.items.length&&<p>Không có nhân viên phù hợp.</p>}{list.data.items.map(st=><Link key={st.id} className={"admin-live-list-item"+(id===st.id?" selected":"")} to={"/admin/staff/"+st.id} aria-current={id===st.id?"page":undefined}>
            <div className="admin-live-row"><strong>{st.employee_code}</strong><OpsBadge value={st.status} labels={staffStatuses}/></div><strong>{st.full_name}</strong><small>{st.email}</small>
          </Link>)}</div>
          <Pagination page={state.page} pageSize={pageSize} total={list.data.total} onPage={page=>update({page,scroll:0})}/>
        </>}
      </>}
      detail={id?<StaffDetail key={id} id={id} onNotice={setNotice}/>:<div className="admin-card admin-live-empty"><h2>Chọn nhân viên</h2><p>Xem hồ sơ, trạng thái lời mời và các thao tác phù hợp.</p></div>}
    />
    {invite&&<OperationDialog title="Mời nhân viên" onClose={()=>setInvite(false)} label="Tạo tài khoản và xếp thư mời" submit={async values=>{
      const staff=await read(api.POST("/api/v1/admin/staff",{headers,body:{full_name:valueOf(values,"name"),username:valueOf(values,"username"),email:valueOf(values,"email"),phone:valueOf(values,"phone")||null}}));
      // Never display or store the preview activation token.
      setNotice("Đã tạo "+staff.employee_code+" và xếp hàng thư mời. Chờ tự kích hoạt; chưa xác nhận Gmail đã nhận.");
      update({q:"",status:"",page:1,scroll:0});
      navigate("/admin/staff/"+staff.id);
    }}>
      <Field label="Họ và tên"><input name="name" required minLength={2} maxLength={150}/></Field>
      <Field label="Tên đăng nhập"><input name="username" required minLength={3} maxLength={50} autoComplete="off"/></Field>
      <Field label="Gmail công việc"><input type="email" name="email" required maxLength={254}/></Field>
      <Field label="Số điện thoại (không bắt buộc)"><input type="tel" name="phone" maxLength={20}/></Field>
      <OpsNotice>Nhân viên tự đặt mật khẩu qua liên kết được gửi. Tài khoản được tạo không đồng nghĩa thư đã đến.</OpsNotice>
    </OperationDialog>}
  </div>;
}
