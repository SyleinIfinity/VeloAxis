import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { getOrder, getCustomer, inventoryLookup } from "./operationsApi";
import { useAdminAccessError } from "../components/AdminLiveUI";

export function OrderLink({id,backTo}:{id:string;backTo?:string}){
  const order=useQuery({queryKey:["admin","orders","detail",id],queryFn:({signal})=>getOrder(id,signal)});
  useAdminAccessError(order.error);
  if(order.isPending)return <span>Đang tra mã đơn…</span>;
  if(order.isError)return <span>Chưa tra được mã đơn · <button className="admin-text-link" onClick={()=>void order.refetch()}>Thử lại</button></span>;
  return <Link to={"/admin/orders/"+id} state={backTo?{fromOperations:backTo}:undefined}>{order.data.number}</Link>;
}
export function VariantLink({id,backTo}:{id:string;backTo?:string}){
  const stock=useQuery({queryKey:["admin","inventory-lookup"],queryFn:({signal})=>inventoryLookup(signal),staleTime:30000});
  useAdminAccessError(stock.error);
  if(stock.isPending)return <span>Đang tra SKU…</span>;
  if(stock.isError)return <span>Chưa tra được SKU · <button className="admin-text-link" onClick={()=>void stock.refetch()}>Thử lại</button></span>;
  const row=stock.data.items.find(v=>v.variant_id===id);
  if(!row)return <span>Không tìm thấy mã SKU {stock.data.complete?"trong danh sách kho":"trong 1.000 SKU đầu tiên"}. Hãy kiểm tra tại mục Kho hàng.</span>;
  return <Link to={"/admin/inventory?"+new URLSearchParams({tab:"stock",variant:id,sku:row.sku})} state={backTo?{fromOperations:backTo}:undefined}>{row.sku}</Link>;
}
export function CustomerLink({id}:{id:string}){
  const customer=useQuery({queryKey:["admin","customers","detail",id],queryFn:({signal})=>getCustomer(id,signal)});
  useAdminAccessError(customer.error);
  if(customer.isPending)return <span>Đang tra khách…</span>;
  if(customer.isError)return <span>Chưa tra được khách</span>;
  return <Link to={"/admin/customers/"+id}>{customer.data.customer_code}</Link>;
}
