import { api, mutationHeaders as headers, ApiError } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { liveResult } from "../components/AdminLiveUI";

export type Schema = components["schemas"];
export type Staff = Schema["StaffDTO"];
export type Issue = Schema["IssueDTO"];
export type Program = Schema["ProgramDTO"];
export type Release = Schema["ReleaseDTO"];
export type Delivery = Schema["DeliveryDTO"];
export type Attempt = Schema["AttemptDTO"];
export type ReportFilters = Required<Schema["ReportQuery"]>;
export const read = async <T>(promise: Promise<{data?:T;error?:unknown;response:Response}>) => liveResult(await promise,"Yêu cầu không thành công.");

export const getStaff=(id:string,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/staff/{staff_id}",{params:{path:{staff_id:id}},signal}));
export const getOrder=(id:string,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/orders/{order_id}",{params:{path:{order_id:id}},signal}));
export const getCustomer=(id:string,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/customers/{customer_id}",{params:{path:{customer_id:id}},signal}));
export const getProgram=(id:string,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/voucher-programs/{program_id}",{params:{path:{program_id:id}},signal}));
export const getRelease=(id:string,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/voucher-releases/{release_id}",{params:{path:{release_id:id}},signal}));
export const getDelivery=(id:string,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/email-outbox/{delivery_id}",{params:{path:{delivery_id:id}},signal}));
export const getIssues=(status?:string,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/issues",{params:{query:{status}},signal}));
export const getAttempts=(id:string,page:number,signal?:AbortSignal)=>read(api.GET("/api/v1/admin/email-outbox/{delivery_id}/attempts",{params:{path:{delivery_id:id},query:{page,page_size:100}},signal}));
export async function allAttempts(id:string,signal?:AbortSignal){
  const first=await getAttempts(id,1,signal);
  const items=[...first.items];
  // Refuse retry unless complete evidence can be read; do not trust one truncated page.
  if(first.total>10000)throw new ApiError(409,"Lịch sử quá lớn, cần đối chiếu thủ công.");
  for(let page=2;items.length<first.total;page++){
    const next=await getAttempts(id,page,signal);
    if(next.total!==first.total||!next.items.length)throw new ApiError(409,"Lịch sử gửi đã thay đổi.");
    items.push(...next.items);
  }
  return {items,total:first.total};
}
export const retryDelivery=(id:string,reason:string,releaseId?:string)=>releaseId
  ? read(api.POST("/api/v1/operations/voucher-releases/{release_id}/deliveries/{delivery_id}/retry",{params:{path:{release_id:releaseId,delivery_id:id}},headers,body:{reason}}))
  : read(api.POST("/api/v1/admin/email-outbox/{delivery_id}/retry",{params:{path:{delivery_id:id}},headers,body:{reason}}));

// There is no Admin GET by variant id. Backoffice must not call public Storefront
// routes. Use the authorized warehouse list, with a bounded shared index.
export async function inventoryLookup(signal?:AbortSignal){
  const items:Schema["StaffInventoryDTO"][]=[];
  const size=100;
  for(let page=1;page<=10;page++){
    const result=await api.GET("/api/v1/staff/inventory",{params:{query:{page,page_size:size}},signal});
    const rows=liveResult(result,"Không tra được mã SKU.");
    items.push(...rows);
    const total=result.response.headers.get("X-Total-Count");
    if(rows.length<size||(total!==null&&items.length>=Number(total)))return {items,complete:true};
  }
  return {items,complete:false};
}
