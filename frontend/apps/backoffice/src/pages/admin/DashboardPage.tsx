import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { api } from "@veloaxis/api-client";
import { PageHeader } from "../../features/admin/components/AdminUI";
import { LiveError, LiveLoading, Section } from "../../features/admin/components/AdminLiveUI";
import { getIssues, read } from "../../features/admin/operations/operationsApi";
import { OpsNotice } from "../../features/admin/operations/OperationUI";

function QueueCard({label,count,loading,error,retry,to,description}:{label:string;count?:number;loading:boolean;error:unknown;retry:()=>void;to:string;description:string}){
  return <div className="admin-card ops-queue-card">
    <span>{label}</span>
    {loading?<LiveLoading label="Đang tải…"/>:error?<LiveError error={error} retry={retry}/>:count===undefined?<strong>Chưa có tổng</strong>:<Link className="ops-count-link" to={to}>{count.toLocaleString("vi-VN")}</Link>}
    <p>{description}</p><Link to={to}>Mở danh sách →</Link>
  </div>;
}
export function DashboardPage(){
  const orders=useQuery({staleTime:0,queryKey:["admin","queue","orders"],queryFn:({signal})=>read(api.GET("/api/v1/admin/orders",{params:{query:{page:1,page_size:1}},signal}))});
  const pending=useQuery({staleTime:0,queryKey:["admin","queue","stocktakes"],queryFn:({signal})=>read(api.GET("/api/v1/staff/inventory/stocktakes",{params:{query:{status:"PENDING",page:1,page_size:1}},signal}))});
  const low=useQuery({staleTime:0,queryKey:["admin","queue","low"],queryFn:async({signal})=>{
    const response=await api.GET("/api/v1/staff/inventory",{params:{query:{stock_status:"LOW_STOCK",threshold:3,page:1,page_size:1}},signal});
    await read(Promise.resolve(response));
    const raw=response.response.headers.get("X-Total-Count");
    return raw!==null&&/^\d+$/.test(raw)?Number(raw):null;
  }});
  const issues=useQuery({staleTime:0,queryKey:["admin","queue","issues"],queryFn:async({signal})=>{
    const [open,review]=await Promise.all([getIssues("OPEN",signal),getIssues("IN_REVIEW",signal)]);
    return new Set([...open,...review].map(r=>r.id)).size;
  }});
  const mail=useQuery({staleTime:0,queryKey:["admin","queue","mail"],queryFn:({signal})=>read(api.GET("/api/v1/admin/email-outbox",{params:{query:{status:"FAILED_PERMANENT",page:1,page_size:1}},signal}))});
  const unknown=useQuery({staleTime:0,queryKey:["admin","queue","mail-unknown"],queryFn:({signal})=>read(api.GET("/api/v1/admin/email-outbox",{params:{query:{status:"OUTCOME_UNKNOWN",page:1,page_size:1}},signal}))});
  const sources=[orders,pending,low,issues,mail,unknown];
  return <div className="backoffice-page-stack ops-page">
    <PageHeader title="Tổng quan điều hành" description="Đầu ca kiểm tra việc cần xử lý; cuối ca đối chiếu kết quả." action={<button className="admin-button" disabled={sources.some(q=>q.isFetching)} onClick={()=>sources.forEach(q=>void q.refetch())}>Làm mới tổng quan</button>}/>
    <h2>Việc cần kiểm tra đầu ca</h2>
    <div className="ops-dashboard-grid">
      <QueueCard label="Đơn hàng" count={orders.data?.total} loading={orders.isPending} error={orders.error} retry={()=>void orders.refetch()} to="/admin/orders?status=ALL" description="Tổng mọi trạng thái; xem đơn và phân công."/>
      <QueueCard label="Phiếu kiểm kê chờ duyệt" count={pending.data?.total} loading={pending.isPending} error={pending.error} retry={()=>void pending.refetch()} to="/admin/inventory?tab=stocktakes" description="Đối chiếu số đếm trước khi duyệt."/>
      <QueueCard label="SKU sắp hết" count={low.data??undefined} loading={low.isPending} error={low.error} retry={()=>void low.refetch()} to="/admin/inventory?tab=stock&stock_status=LOW_STOCK&threshold=3" description="Khả dụng từ 1 đến 3; không tính hết hàng."/>
      <QueueCard label="Sự cố đang mở" count={issues.data} loading={issues.isPending} error={issues.error} retry={()=>void issues.refetch()} to="/admin/issues?status=open" description="Phiếu mới và đang xử lý."/>
      <QueueCard label="Thư lỗi xác nhận" count={mail.data?.total} loading={mail.isPending} error={mail.error} retry={()=>void mail.refetch()} to="/admin/email-outbox?status=FAILED_PERMANENT" description="Kiểm tra điều kiện thử lại theo lịch sử."/>
      <QueueCard label="Thư chưa rõ kết quả" count={unknown.data?.total} loading={unknown.isPending} error={unknown.error} retry={()=>void unknown.refetch()} to="/admin/email-outbox?status=OUTCOME_UNKNOWN" description="Cần đối chiếu, không gửi lại."/>
    </div>
    <Section title="Trong ca · phân công và xử lý">
      <div className="ops-quick-links">
        <Link to="/admin/orders?status=CONFIRMED">Đơn đã xác nhận · kiểm tra người phụ trách</Link>
        <Link to="/admin/orders?status=ALL">Kiểm tra đơn cần đối soát / hàng hoàn trong chi tiết</Link>
        <Link to="/admin/vouchers?tab=releases">Đợt khuyến mãi và người phụ trách</Link>
        <Link to="/admin/staff">Nhân viên và lời mời</Link>
        <Link to="/admin/issues?status=open">Tiếp nhận sự cố</Link>
      </div>
      <OpsNotice>Chưa có API tổng riêng cho đơn chưa gán, COD chưa thu, giao dịch cần đối soát hay chờ nhận hàng hoàn. Các liên kết mở danh sách theo phạm vi API hiện hỗ trợ; không phải số đếm các hàng chờ này.</OpsNotice>
    </Section>
    <Section title="Cuối ca · kiểm tra trước bàn giao">
      <div className="ops-quick-links">
        <Link to="/admin/orders?status=COMPLETED">Đơn hoàn thành – kiểm tra COD đã thu hay chưa</Link>
        <Link to="/admin/orders?status=ALL">Đối soát giao dịch và đơn hàng hoàn</Link>
        <Link to="/admin/inventory?tab=stocktakes">Phiếu chưa duyệt</Link>
        <Link to="/admin/email-outbox?status=FAILED_PERMANENT">Thư lỗi cần xử lý</Link>
        <Link to="/admin/email-outbox?status=OUTCOME_UNKNOWN">Thư cần đối chiếu</Link>
        <Link to="/admin/issues?status=unclosed">Sự cố chưa đóng</Link>
        <Link to="/admin/reports">Báo cáo tiền, kho và CSV</Link>
        <Link to="/admin/audit-logs">Nhật ký gần nhất</Link>
      </div>
      <p>Mở đúng đơn hoặc đợt để giao người tiếp nhận và đọc lại kết quả. Không có API biên bản bàn giao ca, chưa lưu biên bản giả ở frontend.</p>
    </Section>
  </div>;
}
