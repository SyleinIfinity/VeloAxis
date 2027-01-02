import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearchParams } from "react-router";
import { api, ApiError, mutationHeaders as headers } from "@veloaxis/api-client";
import { formatDate, formatVnd } from "../components/AdminUI";
import { Details, LiveError, LiveLoading, Section } from "../components/AdminLiveUI";
import { Pagination } from "../components/AdminMasterDetail";
import { useDraftNavigation } from "../components/useDraftNavigation";
import { Field } from "../catalog/adminCatalog";
import { StaffName, StaffPicker, type StaffChoice } from "../orders/OrderActions";
import { OperationDialog, OperationForm, OpsBadge, OpsNotice, OpsTable, ValidationError, valueOf } from "../operations/OperationUI";
import { getProgram, getRelease, read, type Program, type Release, type Schema } from "../operations/operationsApi";
import { canPublishRelease, integerValue, mailStatuses, recipientStatuses, releaseStatuses, releaseTransitions, vietnamDateTime, vietnamInput } from "../operations/operationsPolicy";
import { MailDetail } from "../operations/MailDetail";
import { ProgramScopeSummary, ruleText, scopes } from "./ProgramEditor";

export const channels={PUBLIC:"Công khai",TARGETED:"Tặng riêng qua Gmail"};
const transitions={pause:"Tạm dừng cấp mới",resume:"Tiếp tục",end:"Kết thúc"};
const impacts={
  pause:"Dừng cấp lượt mới, lượt đã cấp vẫn sử dụng theo điều kiện đã chốt. Không thay đổi giao dịch đã dùng.",
  resume:"Cho phép cấp theo lịch và điều kiện cũ. Hệ thống sẽ kiểm tra lịch, hạn mức và người nhận.",
  end:"Lượt chưa dùng hết hiệu lực. Lượt đang giữ vẫn có thể dùng cho đơn tương ứng. Lượt đã dùng không đổi. Hệ thống dừng cấp mới và hủy thư đang chờ. Không thu hồi được thư đã tiếp nhận hoặc đang xử lý.",
};
function snapshotScope(release:Release){
  const type=release.scope_snapshot.scope_type;
  const items=release.scope_snapshot.items;
  const label=typeof type==="string"&&type in scopes?scopes[type as keyof typeof scopes]:"Chưa rõ";
  const names=Array.isArray(items)?items.flatMap(item=>item&&typeof item==="object"&&typeof item.name==="string"?[item.name]:[]):[];
  return <><strong>{label}</strong>{names.length>0&&<ul className="ops-compact-list">{names.map((name,i)=><li key={i}>{name}</li>)}</ul>}</>;
}
function ReleaseForm({ program, release, onDone, onCancel, stale = false }: {
  program: Program;
  release?: Release;
  onDone: (release: Release) => void;
  onCancel?: () => void;
  stale?: boolean;
}) {
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const canLeave = useDraftNavigation(dirty, saving);
  const [channel, setChannel] = useState<Release["channel"]>(release?.channel ?? "PUBLIC");
  const [choice, setChoice] = useState<StaffChoice | null>(release?.assigned_staff_id
    ? { id: release.assigned_staff_id, label: "Giữ người đang phụ trách" }
    : null);

  async function save(values: FormData) {
    const title = valueOf(values, "title");
    const starts_at = vietnamDateTime(valueOf(values, "start"));
    const ends_at = vietnamDateTime(valueOf(values, "end"));
    const quota = integerValue(valueOf(values, "quota"), 1, 1000000);
    if (!title || !starts_at || !ends_at || starts_at >= ends_at || Date.parse(ends_at) <= Date.now() || quota === null)
      throw new ValidationError("Kiểm tra tiêu đề, lịch và hạn mức. Kết thúc phải sau bắt đầu và ở tương lai.");
    const body: Schema["ReleaseInput"] = {
      title, channel, starts_at, ends_at, quota, assigned_staff_id: choice?.id ?? null,
      promo_code: channel === "PUBLIC" ? valueOf(values, "promo") || null : null,
    };
    if (release) return read(api.PATCH("/api/v1/admin/voucher-releases/{release_id}", {
      params: { path: { release_id: release.id } }, headers, body: { ...body, version: release.version },
    }));
    return read(api.POST("/api/v1/admin/voucher-programs/{program_id}/releases", {
      params: { path: { program_id: program.id } }, headers, body,
    }));
  }

  return <OperationForm
    label="Lưu nháp" closeLabel="Hủy sửa" disabled={!!program.archived_at || stale}
    submit={save} onSuccess={onDone} onBusyChange={setSaving}
    onChange={({ target }) => {
      if ((target instanceof HTMLInputElement || target instanceof HTMLSelectElement) && target.name) setDirty(true);
    }}
    onClose={onCancel && (() => { if (canLeave()) onCancel(); })}
  >
    <p><strong>{program.program_code} · {program.name}</strong> — {ruleText(program)}</p>
    {program.archived_at && <OpsNotice>Chương trình đã lưu trữ, cần khôi phục trước khi tạo hoặc sửa nháp.</OpsNotice>}
    {stale && !saving && <OpsNotice>Đợt đã thay đổi ở nơi khác. Hãy đối chiếu với bản mới nhất rồi hủy sửa.</OpsNotice>}
    <Field label="Tiêu đề đợt"><input name="title" defaultValue={release?.title} required maxLength={160}/></Field>
    <Field label="Kênh">
      <select name="channel" value={channel} onChange={e => setChannel(e.target.value as Release["channel"])}>
        {Object.entries(channels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </Field>
    <Field label="Mã quảng bá (không bắt buộc)">
      <input name="promo" defaultValue={release?.promo_code ?? ""} maxLength={64} disabled={channel !== "PUBLIC"}/>
    </Field>
    <div className="ops-grid">
      <Field label="Bắt đầu (giờ Việt Nam)">
        <input type="datetime-local" name="start" required step={1} defaultValue={release ? vietnamInput(release.starts_at) : ""}/>
      </Field>
      <Field label="Kết thúc (giờ Việt Nam)">
        <input type="datetime-local" name="end" required step={1} defaultValue={release ? vietnamInput(release.ends_at) : ""}/>
      </Field>
      <Field label="Hạn mức cấp (lượt)">
        <input type="number" name="quota" min={1} max={1000000} required step={1} defaultValue={release?.quota}/>
      </Field>
    </div>
    <StaffPicker choice={choice} onChoose={person => { setChoice(person); setDirty(true); }} disabled={saving}/>
    {channel === "TARGETED" && <OpsNotice>Kênh tặng riêng hiện chỉ hỗ trợ lưu nháp và xem trước người nhận.</OpsNotice>}
    <p>Lưu nháp chưa cấp voucher vào ví và chưa gửi email.</p>
  </OperationForm>;
}

function AudiencePreview({release}:{release:Release}){
  const [filter,setFilter]=useState<Schema["AudienceInput"]>();
  const [preview,setPreview]=useState<Schema["AudiencePreviewDTO"]>();
  const [selected,setSelected]=useState<string[]>([]);
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState<unknown>(null);
  const [page,setPage]=useState(1);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(busy)return;
    setPreview(undefined);setSelected([]);setFilter(undefined);setFailure(null);
    const data=new FormData(e.currentTarget);
    const starts_at=vietnamDateTime(valueOf(data,"start")),ends_at=vietnamDateTime(valueOf(data,"end"));
    const min_completed_orders=integerValue(valueOf(data,"orders"),1,2147483647),min_total_spent=integerValue(valueOf(data,"spent"),0,9000000000000);
    if(!starts_at||!ends_at||starts_at>=ends_at||min_completed_orders===null||min_total_spent===null){setFailure(new ValidationError("Kỳ xét mua, số đơn và tổng chi không hợp lệ."));return;}
    const body={starts_at,ends_at,min_completed_orders,min_total_spent};
    setBusy(true);
    try{
      const latest=await getRelease(release.id);
      if(latest.version!==release.version||latest.status!=="DRAFT"||latest.channel!=="TARGETED")throw new ApiError(409,"Đợt đã thay đổi.");
      const result=await read(api.POST("/api/v1/admin/voucher-releases/{release_id}/audience-preview",{params:{path:{release_id:release.id}},headers,body}));
      setFilter(body);setPreview(result);setPage(1);
    }catch(error){setFailure(error);}finally{setBusy(false);}
  }
  return <Section title="Xem trước khách nhận · chưa phát hành">
    <OpsNotice>Danh sách tạm tính có thể gồm đơn COD chưa thu tiền hoặc giao dịch thử nghiệm. Chỉ dùng để xem trước trong khi chờ xác nhận tiêu chí khách thân thiết.</OpsNotice>
    <form onSubmit={submit} onChange={()=>{setPreview(undefined);setSelected([]);setFilter(undefined);}} className="ops-form">
      <fieldset disabled={busy} className="ops-form-fields">
        <div className="ops-grid">
          <Field label="Từ kỳ xét mua (giờ Việt Nam)"><input name="start" type="datetime-local" required/></Field>
          <Field label="Đến kỳ xét mua (không gồm mốc)"><input name="end" type="datetime-local" required/></Field>
          <Field label="Số đơn hoàn tất tối thiểu"><input name="orders" type="number" min={1} required step={1} defaultValue={1}/></Field>
          <Field label="Tổng chi tối thiểu (VND)"><input name="spent" type="number" min={0} required step={1} defaultValue={0}/></Field>
        </div>
        <button className="admin-button" disabled={busy} type="submit">{busy?"Đang tải…":"Xem trước người nhận"}</button>
      </fieldset>
    </form>
    {failure!=null&&(failure instanceof ValidationError?<p role="alert">{failure.message}</p>:<LiveError error={failure} retry={()=>setFailure(null)}/>)}
    {preview&&filter&&<>
      <p>{preview.total} khách phù hợp · đã chọn {selected.length}/{preview.quota} lượt.</p>
      {preview.over_quota&&<OpsNotice>Số người phù hợp vượt hạn mức. Chỉ chọn tối đa {preview.quota} người.</OpsNotice>}
      <OpsTable headers={["Chọn","Khách hàng","Gmail","Số đơn","Tổng chi tạm tính (VND)"]}>
        {preview.items.slice((page-1)*20,page*20).map(c=><tr key={c.id}><td><input type="checkbox" aria-label={"Chọn "+c.customer_code} checked={selected.includes(c.id)} disabled={!selected.includes(c.id)&&selected.length>=Math.min(preview.quota,10000)} onChange={()=>setSelected(old=>old.includes(c.id)?old.filter(id=>id!==c.id):[...old,c.id])}/></td><td>{c.customer_code} · {c.name||"—"}</td><td>{c.email}</td><td>{c.completed_orders}</td><td>{formatVnd(c.total_spent)}</td></tr>)}
      </OpsTable>
      <Pagination page={page} pageSize={20} total={preview.items.length} onPage={setPage}/>
      <button type="button" className="admin-button" onClick={()=>setSelected([])}>Bỏ toàn bộ lựa chọn</button>
      <p>Danh sách xem trước không được lưu vào ví và không gửi thư. Đổi điều kiện sẽ xóa lựa chọn, cần xem trước lại.</p>
    </>}
    <button type="button" className="admin-button primary" disabled>Phát hành tặng riêng (chờ xác nhận)</button>
  </Section>;
}
function Recipients({release}:{release:Release}){
  const [page,setPage]=useState(1);
  const [mail,setMail]=useState<string>();
  const recipients=useQuery({queryKey:["admin","voucher-recipients",release.id,page],queryFn:({signal})=>read(api.GET("/api/v1/admin/voucher-releases/{release_id}/recipients",{params:{path:{release_id:release.id},query:{page,page_size:20}},signal}))});
  return <Section title="Người nhận và tình trạng gửi">
    <Details entries={[
      ["Đã chọn",release.selected_count??"—"],["Đã cấp",release.issued_count],["Bỏ qua",release.skipped_count??"—"],
      ["Đang giữ",release.held_count??"—"],["Đã dùng",release.used_count??"—"],["Hết hạn",release.expired_count??"—"],
    ]}/>
    <p>Số liệu tổng hợp cho cả đợt. Trạng thái gửi thư không cho biết khách đã dùng voucher hay chưa.</p>
    {recipients.isPending?<LiveLoading/>:recipients.isError?<LiveError error={recipients.error} retry={()=>void recipients.refetch()}/>:<>
      {!recipients.data.items.length?<p>Chưa có người nhận.</p>:<OpsTable headers={["Gmail","Người nhận","Mã voucher","Thư","Lần thử","Lý do"]}>
        {recipients.data.items.map((r,i)=><tr key={r.customer_id+":"+i}><td>{r.email||"Chưa có dữ liệu"}</td><td><OpsBadge value={r.status} labels={recipientStatuses}/></td><td>{r.voucher_code||"—"}</td><td>{r.mail_status?<OpsBadge value={r.mail_status} labels={mailStatuses}/>:"—"}{r.delivery_id&&<button type="button" className="admin-text-link" onClick={()=>setMail(r.delivery_id!)}>Chi tiết</button>}</td><td>{r.attempts??"—"}</td><td>{r.reason||r.last_error_code||"—"}</td></tr>)}
      </OpsTable>}
      <Pagination page={page} pageSize={20} total={recipients.data.total} onPage={setPage}/>
    </>}
    {mail&&<div className="ops-nested-detail"><button type="button" className="admin-button" onClick={()=>setMail(undefined)}>Đóng chi tiết thư</button><MailDetail key={mail} id={mail} releaseId={release.id} backTo={"/admin/vouchers/releases/"+release.id}/></div>}
  </Section>;
}

type ReleaseAction = {
  kind: "publish" | "assign" | keyof typeof transitions;
  release: Release;
  program: Program;
};

async function publishRelease({ release, program }: ReleaseAction) {
  const [latest, currentProgram] = await Promise.all([getRelease(release.id), getProgram(program.id)]);
  if (latest.version !== release.version || currentProgram.version !== program.version ||
      !canPublishRelease(latest, !!currentProgram.archived_at)) {
    throw new ApiError(409, "Đợt hoặc chương trình đã thay đổi.");
  }
  return read(api.POST("/api/v1/admin/voucher-releases/{release_id}/publish", {
    params: {
      path: { release_id: release.id },
      header: { "idempotency-key": "admin-publish-" + release.id + "-v" + release.version },
    },
    headers, body: { version: release.version, customer_ids: [] },
  }));
}

function ReleaseConfirmation({ action, onClose, onNotice }: {
  action: ReleaseAction; onClose: () => void; onNotice: (text: string) => void;
}) {
  const { kind, release, program } = action;
  const [choice, setChoice] = useState<StaffChoice | null>(release.assigned_staff_id
    ? { id: release.assigned_staff_id, label: "Giữ người đang phụ trách" }
    : null);
  const title = kind === "publish" ? "Xác nhận phát hành công khai"
    : kind === "assign" ? "Phân công nhân viên" : transitions[kind];

  async function confirm(values: FormData) {
    const path = { release_id: release.id };
    if (kind === "publish") {
      const saved = await publishRelease(action);
      onNotice(saved.status === "SCHEDULED" ? "Đã lên lịch, chưa cấp voucher."
        : "Đã cập nhật trạng thái phát hành: " + releaseStatuses[saved.status] + ".");
      return;
    }
    if (kind === "assign") {
      const assigned_staff_id = choice?.id ?? null;
      if (assigned_staff_id === release.assigned_staff_id) throw new ValidationError("Chưa thay đổi người phụ trách.");
      await read(api.PATCH("/api/v1/admin/voucher-releases/{release_id}/assignment", {
        params: { path }, headers, body: { version: release.version, assigned_staff_id },
      }));
      onNotice("Đã cập nhật người phụ trách.");
      return;
    }
    const reason = valueOf(values, "reason");
    if (!reason) throw new ValidationError("Cần nhập lý do.");
    const options = { params: { path }, headers, body: { version: release.version, reason } };
    const saved = kind === "pause"
      ? await read(api.POST("/api/v1/operations/voucher-releases/{release_id}/pause", options))
      : kind === "resume"
        ? await read(api.POST("/api/v1/admin/voucher-releases/{release_id}/resume", options))
        : await read(api.POST("/api/v1/admin/voucher-releases/{release_id}/end", options));
    onNotice("Đã cập nhật: " + releaseStatuses[saved.status] + ".");
  }

  return <OperationDialog title={title} onClose={onClose} label="Xác nhận" submit={confirm}>
    <p><strong>{release.release_code} · {release.title}</strong></p>
    {kind === "publish" ? <>
      <Details entries={[
        ["Quy tắc chương trình hiện hành", ruleText(program)],
        ["Phạm vi", <ProgramScopeSummary program={program}/>],
        ["Kênh", channels[release.channel]], ["Bắt đầu", formatDate(release.starts_at)],
        ["Kết thúc", formatDate(release.ends_at)], ["Hạn mức", release.quota],
        ["Khách chọn riêng", "Không chọn khách"], ["Email", "Không gửi đợt tặng riêng"],
      ]}/>
      <OpsNotice>
        {Date.parse(release.starts_at) > Date.now() ? "Đợt sẽ lên lịch, chưa cấp ngay." : "Đợt có thể mở ngay khi xác nhận."}
        {" "}Khuyến mãi công khai chỉ hiển thị khi đủ điều kiện.
      </OpsNotice>
    </> : kind === "assign" ? <>
      <p>Người hiện tại: <StaffName id={release.assigned_staff_id}/></p>
      <StaffPicker choice={choice} onChoose={setChoice} disabled={false}/>
    </> : <>
      <OpsNotice>{impacts[kind]}</OpsNotice>
      <Field label="Lý do"><textarea name="reason" required maxLength={1000}/></Field>
    </>}
  </OperationDialog>;
}

function ReleaseDetail({ release, program, refreshing }: { release: Release; program: Program; refreshing: boolean }) {
  const [editing, setEditing] = useState<Release>();
  const [action, setAction] = useState<ReleaseAction>();
  const [notice, setNotice] = useState("");
  const draft = release.status === "DRAFT";
  const locked = !!editing || !!action || refreshing;
  function choose(kind: ReleaseAction["kind"]) {
    if (locked) return;
    setNotice("");
    setAction({ kind, release, program });
  }
  return <>
    <Link to="/admin/vouchers?tab=releases" className="admin-button admin-live-back">← Đợt phát hành</Link>
    {notice && <p role="status" className="admin-live-success">{notice}</p>}
    <Section title={release.release_code + " · " + release.title}>
      <OpsBadge value={release.status} labels={releaseStatuses}/>
      <Details entries={[
        ["Chương trình", <Link to={"/admin/vouchers/programs/" + program.id}>{program.program_code} · {program.name}</Link>],
        ["Kênh", channels[release.channel]], ["Mã quảng bá", release.promo_code || "—"],
        ["Bắt đầu", formatDate(release.starts_at)], ["Kết thúc", formatDate(release.ends_at)],
        ["Hạn mức", release.quota], ["Đã cấp", release.issued_count],
        ["Người phụ trách", <StaffName id={release.assigned_staff_id}/>],
        ["Quy tắc lưu trong đợt", ruleText(release.rule_snapshot)], ["Phạm vi lưu trong đợt", snapshotScope(release)],
      ]}/>
      {draft && <>
        <OpsNotice>Nháp chưa cấp voucher hoặc gửi thư. Khi phát hành, hệ thống áp dụng quy tắc hiện hành của chương trình.</OpsNotice>
        <p>Quy tắc hiện hành: {ruleText(program)} · {scopes[program.scope_type ?? "ALL"]}.</p>
      </>}
      {editing && <OpsNotice>Lưu nháp hoặc hủy sửa trước khi phát hành hay đổi người phụ trách.</OpsNotice>}
      <div className="ops-actions">
        {draft && !program.archived_at && !editing && <button type="button" className="admin-button" disabled={locked}
          onClick={() => { setNotice(""); setEditing(release); }}>Sửa nháp</button>}
        {draft && release.channel === "PUBLIC" && <button type="button" className="admin-button primary"
          disabled={locked || !canPublishRelease(release, !!program.archived_at)}
          onClick={() => choose("publish")}>Xác nhận phát hành</button>}
        {release.status !== "ENDED" && <button type="button" className="admin-button" disabled={locked}
          onClick={() => choose("assign")}>Phân công / gỡ nhân viên</button>}
        {releaseTransitions(release.status, release.ends_at).map(kind =>
          <button key={kind} type="button" className="admin-button" disabled={locked}
            onClick={() => choose(kind)}>{transitions[kind]}</button>)}
      </div>
      <Link to={"/admin/email-outbox?code=" + encodeURIComponent(release.release_code)}>Tra email theo mã đợt</Link>
    </Section>
    {editing && <Section title="Sửa đợt nháp">
      <ReleaseForm key={editing.version} program={program} release={editing}
        stale={!draft || release.version !== editing.version}
        onCancel={() => setEditing(undefined)}
        onDone={() => { setNotice("Đã lưu nháp."); setEditing(undefined); }}/>
    </Section>}
    {draft && !editing && release.channel === "TARGETED" && <AudiencePreview key={release.version} release={release}/>}
    <Recipients release={release}/>
    {action && <ReleaseConfirmation action={action} onClose={() => setAction(undefined)} onNotice={setNotice}/>}
  </>;
}

export function ReleaseWorkspace({id}:{id:string}){
  const [params]=useSearchParams();
  const navigate=useNavigate();
  const release=useQuery({queryKey:["admin","voucher-release",id],queryFn:({signal})=>getRelease(id,signal),enabled:id!=="new"});
  const programId=id==="new"?params.get("program"):release.data?.program_id;
  const program=useQuery({queryKey:["admin","voucher-program",programId],queryFn:({signal})=>getProgram(programId!,signal),enabled:!!programId});
  if(id==="new"&&!programId)return <Section title="Chọn chương trình"><p>Chọn chương trình đang hoạt động trước khi lưu nháp.</p><Link className="admin-button" to="/admin/vouchers">Chương trình</Link></Section>;
  if(id!=="new"&&release.isError)return <LiveError error={release.error} retry={()=>void release.refetch()}/>;
  if(program.isError)return <LiveError error={program.error} retry={()=>void program.refetch()}/>;
  if(program.isPending||(id!=="new"&&release.isPending))return <LiveLoading/>;
  if(id==="new")return <Section title="Lưu đợt nháp"><Link className="admin-button" to={"/admin/vouchers/programs/"+program.data.id}>← Chương trình</Link><ReleaseForm program={program.data} onDone={saved=>navigate("/admin/vouchers/releases/"+saved.id)}/></Section>;
  if(!release.data)return null;
  return <ReleaseDetail release={release.data} program={program.data} refreshing={release.isFetching || program.isFetching}/>;
}
