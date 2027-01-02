import { Link } from "react-router";
import { formatDate, formatVnd } from "../components/AdminUI";
import { Section } from "../components/AdminLiveUI";
import { OpsTable } from "../operations/OperationUI";
import { type Schema } from "../operations/operationsApi";
import { orderStatuses } from "../orders/orderPolicy";

type Summary=Schema["AdminSummaryDTO"];
const number=(v:number)=>v.toLocaleString("vi-VN");
function ReportMetric({name,value,mode}:{name:string;value:string;mode?:string}){
  return <div className="ops-metric"><span>{name}{mode&&<b className="ops-mode">{mode}</b>}</span><strong>{value}</strong></div>;
}

function RevenueChart({data,mode}:{data:Summary["revenue_series"];mode:string}){
  const periods=[...new Set(data.map(row=>row.period_start))].sort();
  const buckets=new Map(data.map(row=>[row.period_start+":"+row.method,row]));
  const maximum=data.reduce((n,row)=>Math.max(n,row.paid_revenue_vnd),1);
  if(!periods.length)return <p>Không có khoản thu trong kỳ đã chọn.</p>;
  return <>
    <p className="ops-legend"><b className="ops-legend-stripe">Stripe</b><b className="ops-legend-cod">COD</b><span>Đơn vị: VND ({mode})</span></p>
    <div className="ops-chart" role="group" aria-label={"Doanh thu đã thu theo kỳ, "+mode}>
      {periods.map(period=><div className="ops-period" key={period}>
        <span>{period}</span>
        <div className="ops-bars">
          {(["STRIPE","COD"] as const).map(method=>{
            const row=buckets.get(period+":"+method);
            // Empty bucket is not a fabricated measurement.
            if(!row)return <span key={method} className="ops-no-bucket">{method}: không có dòng dữ liệu</span>;
            return <div className={"ops-bar-row "+method.toLowerCase()} key={method} tabIndex={0} title={method+" · "+formatVnd(row.paid_revenue_vnd)} aria-label={period+" "+method+" "+formatVnd(row.paid_revenue_vnd)}>
              <span className="ops-bar-track"><span style={{width:Math.max(0,row.paid_revenue_vnd/maximum*100)+"%"}}/></span>
              <span>{formatVnd(row.paid_revenue_vnd)}</span>
            </div>;
          })}
        </div>
      </div>)}
    </div>
    <details open><summary>Bảng doanh thu theo kỳ ({mode}, VND)</summary><OpsTable headers={["Kỳ","Phương thức","Đơn đã thu","Tiền đã thu","Tiền hàng","Giảm giá","Vận chuyển"]}>
      {data.map(r=><tr key={r.period_start+":"+r.method}><td>{r.period_start}</td><td>{r.method}</td><td>{number(r.paid_orders)}</td><td>{formatVnd(r.paid_revenue_vnd)}</td><td>{formatVnd(r.subtotal_vnd)}</td><td>{formatVnd(r.discount_vnd)}</td><td>{formatVnd(r.shipping_vnd)}</td></tr>)}
    </OpsTable></details>
  </>;
}

export function ReportView({data:s}:{data:Summary}){
  const mode=s.filters.payment_mode??"Chưa rõ";
  return <>
    <div className="ops-report-meta"><strong>Chế độ tiền: <span className="ops-mode">{mode}</span></strong><span>Cập nhật: {formatDate(s.as_of)} · {s.timezone}</span><span>Ngày đầu: {s.filters.from??"—"} · Mốc kết thúc (không tính): {s.filters.to??"—"}</span></div>
    <Section title="Tiền và kết quả trong kỳ">
      <p>Báo cáo tách tiền đã thu theo chế độ TEST và LIVE. Khi đối chiếu COD, hãy kiểm tra cả LIVE, kể cả khi đang dùng cửa hàng thử nghiệm. Các số liệu về đơn, nhân viên và lượt voucher tính theo kỳ đã chọn.</p>
      <div className="ops-metrics">
        <ReportMetric name="Tiền đã thu" value={formatVnd(s.paid_revenue_vnd)} mode={mode}/>
        <ReportMetric name="Đơn đã thu" value={number(s.paid_orders)} mode={mode}/>
        <ReportMetric name="Tiền hàng" value={formatVnd(s.subtotal_vnd)} mode={mode}/>
        <ReportMetric name="Giảm giá" value={formatVnd(s.discount_vnd)} mode={mode}/>
        <ReportMetric name="Phí vận chuyển" value={formatVnd(s.shipping_vnd)} mode={mode}/>
        <ReportMetric name="Tổng đơn trong kỳ" value={number(s.total_orders)}/>
        <ReportMetric name="Đơn hủy" value={number(s.cancelled_orders)}/>
        <ReportMetric name="Tỷ lệ hủy" value={s.cancellation_rate_pct===null?"Không có mẫu số":s.cancellation_rate_pct.toLocaleString("vi-VN",{maximumFractionDigits:2})+"%"}/>
      </div>
      <h3>Tiền đã thu theo phương thức ({mode})</h3>
      <OpsTable headers={["Phương thức","Đơn đã thu","VND"]}>{s.revenue_by_method.map(r=><tr key={r.method}><td>{r.method}</td><td>{number(r.paid_orders)}</td><td>{formatVnd(r.paid_revenue_vnd)}</td></tr>)}</OpsTable>
      {!s.revenue_by_method.length&&<p>Không có dòng doanh thu.</p>}
      <h3>Diễn biến theo kỳ ({mode})</h3>
      <RevenueChart data={s.revenue_series} mode={mode}/>
      <h3>Tình trạng đơn trong kỳ</h3>
      <OpsTable headers={["Trạng thái","Số đơn"]}>{Object.entries(s.orders_by_status).map(([key,count])=><tr key={key}><td>{orderStatuses[key as keyof typeof orderStatuses]??key}</td><td>{number(count)}</td></tr>)}</OpsTable>
      <p>Danh sách đơn chưa hỗ trợ cùng bộ lọc kỳ báo cáo; không liên kết số liệu theo kỳ đến danh sách khác phạm vi.</p>
    </Section>
    <Section title={"Sản phẩm bán chạy · "+mode}>
      {!s.top_products.length?<p>Không có sản phẩm bán trong phạm vi tiền đã thu.</p>:<OpsTable headers={["Mã","Tên","Số lượng","Đơn đã thu","Tiền hàng (VND)"]}>{s.top_products.map(p=><tr key={p.product_code}><td>{p.product_code}</td><td>{p.product_name}</td><td>{number(p.units_sold)}</td><td>{number(p.paid_orders)}</td><td>{formatVnd(p.subtotal_vnd)}</td></tr>)}</OpsTable>}
    </Section>
    <Section title="Voucher và nhân viên trong kỳ">
      <div className="ops-metrics">
        <ReportMetric name="Lượt cấp" value={number(s.issued_vouchers)}/>
        <ReportMetric name="Lượt dùng" value={number(s.used_vouchers)}/>
        <ReportMetric name="Tiền giảm đã thu" value={formatVnd(s.paid_voucher_discount_vnd)} mode={mode}/>
      </div>
      <OpsTable headers={["Mã đợt","Cấp","Dùng","Tiền giảm đã thu · "+mode]}>{s.voucher_performance.map(v=><tr key={v.release_code}><td>{v.release_code}</td><td>{number(v.issued)}</td><td>{number(v.used)}</td><td>{formatVnd(v.paid_discount_vnd)}</td></tr>)}</OpsTable>
      {!s.voucher_performance.length&&<p>Không có dữ liệu đợt trong kỳ.</p>}
      <h3>Nhân viên</h3>
      <OpsTable headers={["Mã nhân viên","Hoàn thành","Hủy"]}>{s.staff_performance.map(r=><tr key={r.employee_code}><td><Link to={"/admin/staff?q="+encodeURIComponent(r.employee_code)}>{r.employee_code}</Link></td><td>{number(r.completed)}</td><td>{number(r.cancelled)}</td></tr>)}</OpsTable>
      {!s.staff_performance.length&&<p>Không có kết quả nhân viên trong kỳ.</p>}
    </Section>
    <Section title="Tồn kho tại thời điểm xem (không phải tồn cuối kỳ)">
      <div className="ops-metrics">
        <ReportMetric name="Tồn thực" value={number(s.total_on_hand)}/>
        <ReportMetric name="Đang giữ" value={number(s.total_reserved)}/>
        <ReportMetric name="SKU sắp hết" value={number(s.low_stock_skus)}/>
        <ReportMetric name="SKU hết hàng" value={number(s.out_of_stock_skus)}/>
      </div>
      <p>Ngưỡng sắp hết: {s.filters.threshold} · cập nhật {formatDate(s.as_of)}</p>
      {!s.low_stock_items.length?<p>Không có SKU tồn thấp trong dữ liệu trả về.</p>:<OpsTable headers={["SKU","Mã sản phẩm","Tên","Khả dụng"]}>{s.low_stock_items.map(row=><tr key={row.sku}><td><Link to={"/admin/inventory?"+new URLSearchParams({tab:"stock",q:row.sku})}>{row.sku}</Link></td><td>{row.product_code}</td><td>{row.product_name}</td><td>{number(row.available)}</td></tr>)}</OpsTable>}
      <Link className="admin-button" to={"/admin/inventory?"+new URLSearchParams({tab:"stock",stock_status:"LOW_STOCK",threshold:String(s.filters.threshold??3)})}>Mở danh sách tồn thấp</Link>
    </Section>
  </>;
}
