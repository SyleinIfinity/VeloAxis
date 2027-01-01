import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { ApiError } from "@veloaxis/api-client";
import { ConfirmDialog, errorMessage, useAdminAccessError } from "../components/AdminLiveUI";

export const pageSize = 20;
export const valueOf = (values: FormData, name: string) => String(values.get(name) ?? "").trim();

export function refreshOperations(cache: QueryClient) {
  // Staff changes may unassign orders/releases; email/release actions also change reports/audit.
  return cache.invalidateQueries({ predicate: q => ["admin", "admin-inventory", "admin-catalog", "stocktakes", "staff"].includes(String(q.queryKey[0])) });
}
export function OpsBadge({ value, labels }: { value: string; labels: Record<string, string> }) {
  const tone = ["ACTIVE","APPROVED","PROVIDER_ACCEPTED","RESOLVED","GRANTED","ISSUED"].includes(value) ? "success"
    : ["REVOKED","FAILED_PERMANENT","OUTCOME_UNKNOWN","SKIPPED"].includes(value) ? "danger"
      : ["INVITED","OPEN","IN_REVIEW","SCHEDULED","PAUSED","SUSPENDED","PENDING","SELECTED"].includes(value) ? "warning" : "neutral";
  return <span className={"admin-badge " + tone}>{labels[value] ?? value}</span>;
}
export function OpsSelect({ label, value, onChange, options, all = "Tất cả" }: {
  label:string; value:string; onChange:(value:string)=>void; options:Record<string,string>; all?:string;
}) {
  return <label className="admin-field"><span>{label}</span><select value={value} onChange={e=>onChange(e.target.value)}>
    <option value="">{all}</option>{Object.entries(options).map(([key,text])=><option key={key} value={key}>{text}</option>)}
  </select></label>;
}
export function OpsTable({ headers, children }: {headers:string[]; children:ReactNode}) {
  return <div className="ops-table-scroll" tabIndex={0} role="region" aria-label={headers.join(", ")}>
    <table className="admin-operations-table"><thead><tr>{headers.map(h=><th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{children}</tbody></table>
  </div>;
}
export function OpsNotice({ children }: {children:ReactNode}) { return <p className="admin-live-warning">{children}</p>; }

export function OperationForm({ children, submit, onSuccess, onClose, label = "Lưu", confirm, disabled = false, onFailure }: {
  children:ReactNode; submit:(data:FormData)=>Promise<void>; onSuccess?:()=>void; onClose?:()=>void;
  label?:string; confirm?:string; disabled?:boolean; onFailure?:(error:unknown)=>void;
}) {
  const cache=useQueryClient();
  const inFlight=useRef(false);
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState<unknown>(null);
  const [blocked,setBlocked]=useState(false);
  const [saved,setSaved]=useState(false);
  useAdminAccessError(failure);
  async function execute(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(inFlight.current || blocked || disabled || saved) return;
    const values=new FormData(event.currentTarget);
    if(confirm && !window.confirm(confirm)) return;
    inFlight.current=true; setBusy(true); setFailure(null);
    try{
      await submit(values);
      setSaved(true);
      await refreshOperations(cache);
      onSuccess?.();
    }catch(error){
      setFailure(error);
      if (!(error instanceof ApiError) || error.status === 409 || error.status >= 500 || [401,403,404].includes(error.status)){
        // No blind replay when the response might be stale or ambiguous.
        if(!(error instanceof ValidationError)){
          setBlocked(true);
          await refreshOperations(cache);
          onFailure?.(error);
        }
      }
    }finally{inFlight.current=false;setBusy(false);}
  }
  return <form onSubmit={execute} className="ops-form">
    <fieldset className="ops-form-fields" disabled={busy||blocked||saved||disabled}>{children}</fieldset>
    {failure!=null&&<p role="alert" className="admin-live-warning">{failure instanceof ValidationError? failure.message:errorMessage(failure)}</p>}
    {blocked&&<p role="alert">Đã yêu cầu đọc lại dữ liệu. Hãy đối chiếu kết quả mới, đóng và mở lại form; không tự gửi lại yêu cầu.</p>}
    {saved&&<p role="status" className="admin-live-success">Đã lưu vào máy chủ.</p>}
    <div className="admin-modal-actions">
      {onClose&&<button type="button" className="admin-button" disabled={busy} onClick={onClose}>Đóng</button>}
      <button type="submit" className="admin-button primary" disabled={busy||blocked||saved||disabled}>{busy?"Đang gửi…":label}</button>
    </div>
  </form>;
}
export class ValidationError extends Error {}
export function OperationDialog({ title, children, onClose, submit, onSuccess, label, confirm, disabled }:{
  title:string; children:ReactNode; onClose:()=>void; submit:(data:FormData)=>Promise<void>; onSuccess?:()=>void; label?:string; confirm?:string; disabled?:boolean;
}){
  // Escape cannot close while a mutation is sending: keep modal mounted, including the confirmation form.
  const [busy,setBusy]=useState(false);
  return <ConfirmDialog title={title} busy={busy} onClose={onClose}>
    <OperationForm label={label} confirm={confirm} disabled={disabled} onClose={onClose}
      submit={async data=>{setBusy(true);try{await submit(data);}finally{setBusy(false);}}}
      onSuccess={()=>{onSuccess?.();onClose();}}>
      {children}
    </OperationForm>
  </ConfirmDialog>;
}
