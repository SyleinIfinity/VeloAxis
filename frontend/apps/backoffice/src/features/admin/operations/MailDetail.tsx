import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@veloaxis/api-client";
import { formatDate } from "../components/AdminUI";
import { Details, LiveError, LiveLoading, Section } from "../components/AdminLiveUI";
import { Pagination } from "../components/AdminMasterDetail";
import { Field } from "../catalog/adminCatalog";
import { OperationDialog, OpsBadge, OpsNotice, OpsTable, valueOf, ValidationError } from "./OperationUI";
import { allAttempts, getDelivery, getRelease, getOrder, retryDelivery, type Delivery, type Release, type Schema } from "./operationsApi";
import { mailStatuses, retryEligibility } from "./operationsPolicy";
import { OrderLink } from "./RelatedRecords";

function sourceIssue(delivery:Delivery, release?:Release, order?:Schema["AdminOrderDTO"]){
  if(release && (!["ACTIVE","SCHEDULED","PAUSED"].includes(release.status)||Date.parse(release.starts_at)>Date.now()||Date.parse(release.ends_at)<=Date.now()))return "Đợt đã hết hiệu lực hoặc chưa đến kỳ gửi.";
  if(!order)return null;
  if(delivery.event_type==="ORDER_DELIVERY_FAILED"&&order.status!=="SHIPPING")return "Đơn không còn ở bước giao hàng.";
  if(delivery.event_type==="ORDER_COD_COLLECTED"&&(order.payment_method!=="cod"||order.status!=="COMPLETED"))return "Đơn không còn phù hợp với thư xác nhận COD.";
  if(delivery.event_type==="ORDER_PAYMENT_SUCCEEDED"&&(!order.paid_at||!order.settled_payment_id))return "Chưa có khoản thu được phân bổ.";
  return null;
}

export function MailDetail({id,releaseId,backTo}:{id:string;releaseId?:string;backTo?:string}){
  const detail=useQuery({queryKey:["admin","email-delivery",id],queryFn:({signal})=>getDelivery(id,signal)});
  const attempts=useQuery({queryKey:["admin","mail-attempts",id],queryFn:({signal})=>allAttempts(id,signal)});
  const release=useQuery({queryKey:["admin","voucher-release",releaseId],enabled:!!releaseId,queryFn:({signal})=>getRelease(releaseId!,signal),staleTime:0});
  const orderId=detail.data?.order_id;
  const order=useQuery({queryKey:["admin","orders","detail",orderId],enabled:!!orderId,queryFn:({signal})=>getOrder(orderId!,signal),staleTime:0});
  const [confirm,setConfirm]=useState<Delivery>();
  const [notice,setNotice]=useState("");
  const [page,setPage]=useState(1);
  if(detail.isPending)return <LiveLoading/>;
  if(detail.isError)return <LiveError error={detail.error} retry={()=>void detail.refetch()}/>;
  const d=detail.data;
  const eligibility=attempts.isSuccess?retryEligibility(d,attempts.data.items,attempts.data.total)
    ??((releaseId&&!release.isSuccess)||(orderId&&!order.isSuccess)?"Chưa đọc được nguồn nghiệp vụ.":sourceIssue(d,release.data,order.data))
    :"Cần tải đầy đủ lịch sử lần gửi.";
  const sorted=attempts.data?[...attempts.data.items].sort((a,b)=>b.attempt_no-a.attempt_no):[];
  return <>
    {notice&&<p role="status" className="admin-live-success">{notice}</p>}
    <Section title="Chi tiết lần gửi">
      <OpsBadge value={d.status} labels={mailStatuses}/>
      <Details entries={[
        ["Loại sự kiện",d.event_type],["Người nhận",d.recipient],
        ["Đơn",d.order_id?<OrderLink id={d.order_id} backTo={backTo}/>:"—"],
        ["Voucher",d.voucher_id?"Có liên kết voucher":"—"],["Tạo lúc",formatDate(d.created_at)],
        ["Đã thử",d.attempt_count],["Mã lỗi cuối",d.last_error_code||"—"],
        ["Hạn thử tiếp",formatDate(d.next_attempt_at)],["Tiếp nhận lúc",d.accepted_at?formatDate(d.accepted_at):"—"],
        ["Bằng chứng nhà cung cấp",d.provider_message_id?"Có mã tiếp nhận":"Chưa có"],
      ]}/>
      <OpsNotice>Nhà cung cấp tiếp nhận không đồng nghĩa người nhận đã đọc. Không hiển thị nội dung thư. Điều kiện nguồn, khóa gửi và tình trạng ví còn được máy chủ kiểm tra khi thử lại.</OpsNotice>
      <button type="button" className="admin-button" disabled={detail.isFetching||attempts.isFetching||release.isFetching||order.isFetching} onClick={()=>{void detail.refetch();void attempts.refetch();if(releaseId)void release.refetch();if(orderId)void order.refetch();}}>Làm mới tình trạng</button>
      {eligibility?<p>{eligibility}</p>:<button type="button" className="admin-button primary" disabled={detail.isFetching||attempts.isFetching||release.isFetching||order.isFetching} onClick={()=>setConfirm(d)}>Thử lại lần gửi</button>}
    </Section>
    <Section title="Lịch sử thử gửi">
      {attempts.isPending?<LiveLoading/>:attempts.isError?<LiveError error={attempts.error} retry={()=>void attempts.refetch()}/>:<>
        {!sorted.length?<p>Chưa có lần gửi.</p>:<OpsTable headers={["Lần","Bắt đầu","Kết thúc","Trạng thái","Mã lỗi","Tiếp nhận"]}>
          {sorted.slice((page-1)*20,page*20).map(a=><tr key={a.attempt_no}><td>{a.attempt_no}</td><td>{formatDate(a.started_at)}</td><td>{a.finished_at?formatDate(a.finished_at):"—"}</td><td>{a.status}</td><td>{a.error_code||"—"}</td><td>{a.provider_message_id?"Có":"—"}</td></tr>)}
        </OpsTable>}
        <Pagination page={page} pageSize={20} total={attempts.data.total} onPage={setPage}/>
      </>}
    </Section>
    {confirm&&<OperationDialog title="Xác nhận thử lại email" onClose={()=>setConfirm(undefined)} label="Xếp hàng gửi lại" submit={async values=>{
      const reason=valueOf(values,"reason");
      if(!reason)throw new ValidationError("Cần lý do thử lại.");
      const [current,history]=await Promise.all([getDelivery(id),allAttempts(id)]);
      if(retryEligibility(current,history.items,history.total)||current.status!==confirm.status||current.attempt_count!==confirm.attempt_count||current.next_attempt_at!==confirm.next_attempt_at)throw new ApiError(409,"Lần gửi đã thay đổi hoặc không còn đủ điều kiện.");
      const [currentRelease,currentOrder]=await Promise.all([releaseId?getRelease(releaseId):undefined,current.order_id?getOrder(current.order_id):undefined]);
      const problem=sourceIssue(current,currentRelease,currentOrder);
      if(problem)throw new ApiError(409,problem);
      const saved=await retryDelivery(id,reason,releaseId);
      setNotice(saved.status==="PENDING"?"Đã xếp hàng gửi lại. Không cấp thêm voucher và chưa xác nhận đã gửi.":"Đã ghi nhận yêu cầu; đối chiếu trạng thái mới.");
    }}>
      <p>{confirm.event_type} · {confirm.recipient}</p><OpsNotice>Chỉ gửi lại lần thất bại đủ điều kiện; máy chủ kiểm tra sự kiện còn hiệu lực. Không cấp thêm voucher.</OpsNotice>
      <Field label="Lý do thử lại"><textarea name="reason" required maxLength={255}/></Field>
    </OperationDialog>}
  </>;
}
