import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import { formatVnd, formatDate } from "../components/AdminUI";
import { Details, LiveError, LiveLoading, Section } from "../components/AdminLiveUI";
import { Pagination, useDebouncedSearch } from "../components/AdminMasterDetail";
import { Field } from "../catalog/adminCatalog";
import { OperationDialog, OperationForm, OpsNotice, ValidationError, valueOf } from "../operations/OperationUI";
import { getProgram, inventoryLookup, read, type Program, type Schema } from "../operations/operationsApi";
import { integerValue } from "../operations/operationsPolicy";

type Scope = NonNullable<Schema["ProgramInput"]["scope_type"]>;
export const scopes:Record<Scope,string>={ALL:"Toàn bộ",CATEGORY:"Danh mục",PRODUCT:"Mẫu sản phẩm",VARIANT:"SKU"};
export function ruleText(rule:{discount_type?:unknown;discount_value?:unknown;max_discount_amount?:unknown;min_spend_amount?:unknown}){
  if(typeof rule.discount_value!=="number")return "Chưa có quy tắc";
  const reduction=rule.discount_type==="PERCENT"?rule.discount_value+"%"+(typeof rule.max_discount_amount==="number"?" (tối đa "+formatVnd(rule.max_discount_amount)+")":""):formatVnd(rule.discount_value);
  return "Giảm "+reduction+(typeof rule.min_spend_amount==="number"?" · Đơn từ "+formatVnd(rule.min_spend_amount):"");
}

function SelectedLabel({scope,id,known}:{scope:Scope;id:string;known?:string}){
  const product=useQuery({
    queryKey:["admin","voucher-scope-name",scope,id],enabled:!known&&scope==="PRODUCT",
    queryFn:async({signal})=>{
      const p=await read(api.GET("/api/v1/admin/products/{id}",{params:{path:{id}},signal}));
      return p.product_code+" · "+p.name;
    },
  });
  const stock=useQuery({queryKey:["admin","inventory-lookup"],enabled:!known&&scope==="VARIANT",queryFn:({signal})=>inventoryLookup(signal),staleTime:30000});
  const row=stock.data?.items.find(v=>v.variant_id===id);
  return <span>{known??(product.data??(row?row.sku+" · "+row.product_name:product.isFetching||stock.isFetching?"Đang tra đối tượng…":"Đối tượng đã lưu, chưa tra được tên/mã"))}</span>;
}
function ScopePicker({scope,ids,onChange}:{scope:Scope;ids:string[];onChange:(ids:string[])=>void}){
  const [q,setQ]=useState("");
  const search=useDebouncedSearch(q);
  const [page,setPage]=useState(1);
  const [selectedPage,setSelectedPage]=useState(1);
  const [known,setKnown]=useState<Record<string,string>>({});
  const categories=useQuery({queryKey:["admin-catalog","categories"],enabled:scope==="CATEGORY",queryFn:({signal})=>read(api.GET("/api/v1/admin/categories",{signal}))});
  const products=useQuery({queryKey:["admin","voucher-scope-products",search,page],enabled:scope==="PRODUCT"||scope==="VARIANT",queryFn:({signal})=>read(api.GET("/api/v1/admin/products",{params:{query:{q:search,page,page_size:10}},signal}))});
  const categoryOptions=(categories.data??[]).map(c=>({id:c.id,label:c.category_code+" · "+c.name}));
  const options=scope==="CATEGORY"?categoryOptions.filter(c=>c.label.toLocaleLowerCase("vi").includes(search.toLocaleLowerCase("vi"))):
    (products.data?.items??[]).flatMap(p=>scope==="PRODUCT"?[{id:p.id,label:p.product_code+" · "+p.name}]:p.variants.map(v=>({id:v.id,label:v.sku+" · "+p.name+" · "+v.color+" "+v.size})));
  const visible=scope==="CATEGORY"?options.slice((page-1)*10,page*10):options;
  const pending=scope==="CATEGORY"?categories.isPending:products.isPending;
  const failure=scope==="CATEGORY"?categories.error:products.error;
  function toggle(id:string,label:string){
    setKnown(old=>({...old,[id]:label}));
    if(ids.includes(id))onChange(ids.filter(x=>x!==id));
    else if(ids.length<500)onChange([...ids,id]);
  }
  return <div className="ops-picker">
    <Field label={"Tìm "+scopes[scope]+" theo mã hoặc tên"}><input type="search" value={q} onChange={e=>{setQ(e.target.value);setPage(1);}}/></Field>
    {failure?<LiveError error={failure} retry={()=>void(scope==="CATEGORY"?categories.refetch():products.refetch())}/>:pending||search!==q.trim()?<LiveLoading/>:<>
      <div className="ops-options">{!visible.length&&<p>Không có kết quả.</p>}{visible.map(item=><label key={item.id}><input type="checkbox" checked={ids.includes(item.id)} disabled={!ids.includes(item.id)&&ids.length>=500} onChange={()=>toggle(item.id,item.label)}/>{item.label}</label>)}</div>
      <Pagination page={page} pageSize={10} total={scope==="CATEGORY"?options.length:products.data?.total??0} onPage={setPage}/>
    </>}
    <strong>Đã chọn {ids.length}/500</strong>
    {ids.slice((selectedPage-1)*20,selectedPage*20).map(id=><div className="ops-selection" key={id}>
      <SelectedLabel id={id} scope={scope} known={known[id]??categoryOptions.find(c=>c.id===id)?.label??options.find(c=>c.id===id)?.label}/>
      <button className="admin-button" type="button" onClick={()=>{onChange(ids.filter(x=>x!==id));if((selectedPage-1)*20>=ids.length-1)setSelectedPage(Math.max(1,selectedPage-1));}}>Bỏ chọn</button>
    </div>)}
    {ids.length>20&&<Pagination page={selectedPage} pageSize={20} total={ids.length} onPage={setSelectedPage}/>}
    {!!ids.length&&<button type="button" className="admin-button" onClick={()=>{onChange([]);setSelectedPage(1);}}>Bỏ toàn bộ lựa chọn</button>}
  </div>;
}

export function ProgramScopeSummary({program}:{program:Program}){
  const scope=program.scope_type??"ALL";
  const ids=program.scope_ids??[];
  const [page,setPage]=useState(1);
  const categories=useQuery({queryKey:["admin-catalog","categories"],enabled:scope==="CATEGORY",queryFn:({signal})=>read(api.GET("/api/v1/admin/categories",{signal}))});
  if(scope==="ALL")return <span>Toàn bộ sản phẩm</span>;
  return <div><strong>{scopes[scope]} · {ids.length} đối tượng</strong>
    <ul className="ops-compact-list">{ids.slice((page-1)*10,page*10).map(id=><li key={id}><SelectedLabel id={id} scope={scope} known={categories.data?.find(c=>c.id===id)?categories.data.find(c=>c.id===id)!.category_code+" · "+categories.data.find(c=>c.id===id)!.name:undefined}/></li>)}</ul>
    {ids.length>10&&<Pagination page={page} pageSize={10} total={ids.length} onPage={setPage}/>}
  </div>;
}
export function ProgramEditor({program,onDone}:{program?:Program;onDone:(p:Program)=>void}){
  const [type,setType]=useState<"FIXED"|"PERCENT">(program?.discount_type??"FIXED");
  const [scope,setScope]=useState<Scope>(program?.scope_type??"ALL");
  const [ids,setIds]=useState<string[]>(program?.scope_ids??[]);
  return <OperationForm label={program?"Lưu chương trình":"Tạo chương trình"} submit={async values=>{
    const max=9000000000000;
    const discount=integerValue(valueOf(values,"value"),1,type==="PERCENT"?100:max);
    const cap=type==="PERCENT"?integerValue(valueOf(values,"cap"),1,max):null;
    const min=integerValue(valueOf(values,"min"),0,max);
    const name=valueOf(values,"name");
    if(!name||discount===null||min===null||(type==="PERCENT"&&cap===null)||(scope!=="ALL"&&!ids.length))throw new ValidationError("Kiểm tra tên, mức giảm, trần giảm, đơn tối thiểu và phạm vi.");
    const body:Schema["ProgramInput"]={name,description:valueOf(values,"description"),discount_type:type,discount_value:discount,max_discount_amount:cap,min_spend_amount:min,scope_type:scope,scope_ids:scope==="ALL"?[]:ids};
    const saved=program?await read(api.PATCH("/api/v1/admin/voucher-programs/{program_id}",{params:{path:{program_id:program.id}},headers,body:{...body,version:program.version}})):await read(api.POST("/api/v1/admin/voucher-programs",{headers,body}));
    onDone(saved);
  }}>
    <Field label="Tên chương trình"><input name="name" defaultValue={program?.name} required maxLength={160}/></Field>
    <Field label="Mô tả"><textarea name="description" defaultValue={program?.description} maxLength={10000}/></Field>
    <Field label="Kiểu giảm"><select value={type} onChange={e=>setType(e.target.value as typeof type)}><option value="FIXED">Số tiền (VND)</option><option value="PERCENT">Phần trăm (%)</option></select></Field>
    <div className="ops-grid">
      <Field label={type==="PERCENT"?"Mức giảm (%)":"Mức giảm (VND)"}><input key={type} type="number" name="value" required min={1} max={type==="PERCENT"?100:9000000000000} step={1} defaultValue={program?.discount_type===type?program.discount_value:undefined}/></Field>
      {type==="PERCENT"&&<Field label="Trần giảm (VND)"><input type="number" name="cap" required min={1} max={9000000000000} step={1} defaultValue={program?.max_discount_amount??undefined}/></Field>}
      <Field label="Chi tối thiểu (VND)"><input type="number" name="min" required min={0} max={9000000000000} step={1} defaultValue={program?.min_spend_amount??0}/></Field>
    </div>
    <Field label="Phạm vi"><select value={scope} onChange={e=>{if(ids.length&&!window.confirm("Đổi phạm vi sẽ bỏ lựa chọn hiện tại. Tiếp tục?"))return;setScope(e.target.value as Scope);setIds([]);}}>{Object.entries(scopes).map(([key,label])=><option value={key} key={key}>{label}</option>)}</select></Field>
    {scope!=="ALL"&&<ScopePicker key={scope} scope={scope} ids={ids} onChange={setIds}/>}
    <OpsNotice>Chỉnh sửa chương trình không đổi điều kiện chốt của các đợt đã phát hành. Đợt nháp sẽ dùng điều kiện của chương trình khi phát hành.</OpsNotice>
  </OperationForm>;
}

export function ProgramWorkspace({id}:{id:string}){
  const navigate=useNavigate();
  const detail=useQuery({queryKey:["admin","voucher-program",id],queryFn:({signal})=>getProgram(id,signal),enabled:id!=="new"});
  const [editing,setEditing]=useState<Program>();
  const [archive,setArchive]=useState<Program>();
  const [notice,setNotice]=useState("");
  if(id==="new")return <Section title="Soạn chương trình mới"><Link className="admin-button" to="/admin/vouchers">← Danh sách</Link><ProgramEditor onDone={p=>navigate("/admin/vouchers/programs/"+p.id)}/></Section>;
  if(detail.isPending)return <LiveLoading/>;
  if(detail.isError)return <LiveError error={detail.error} retry={()=>void detail.refetch()}/>;
  const p=detail.data;
  return <>
    <Link className="admin-button admin-live-back" to="/admin/vouchers">← Chương trình</Link>
    {notice&&<p role="status" className="admin-live-success">{notice}</p>}
    <Section title={p.program_code+" · "+p.name}>
      <Details entries={[
        ["Mô tả",p.description||"—"],["Quy tắc",ruleText(p)],["Phạm vi",scopes[p.scope_type??"ALL"]],
        ["Đối tượng",<ProgramScopeSummary key={p.version} program={p}/>],
        ["Trạng thái",p.archived_at?"Lưu trữ "+formatDate(p.archived_at):"Có thể tạo đợt"],
      ]}/>
      <div className="ops-actions">
        {!p.archived_at&&<Link className="admin-button primary" to={"/admin/vouchers/releases/new?program="+p.id}>Tạo đợt nháp</Link>}
        <Link className="admin-button" to={"/admin/vouchers?tab=releases&program="+p.id}>Các đợt của chương trình</Link>
        {!p.archived_at&&<button type="button" className="admin-button" disabled={detail.isFetching} onClick={()=>setEditing(v=>v?undefined:p)}>{editing?"Đóng form":"Chỉnh sửa"}</button>}
        <button type="button" className="admin-button" disabled={detail.isFetching} onClick={()=>setArchive(p)}>{p.archived_at?"Khôi phục chương trình":"Lưu trữ"}</button>
      </div>
    </Section>
    {editing&&!p.archived_at&&<Section title="Sửa chương trình"><ProgramEditor key={editing.id+":"+editing.version} program={editing} onDone={()=>{setNotice("Đã lưu chương trình.");setEditing(undefined);}}/></Section>}
    {archive&&<OperationDialog title={archive.archived_at?"Khôi phục chương trình":"Lưu trữ chương trình"} onClose={()=>setArchive(undefined)} label="Xác nhận" submit={async()=>{
      await read(api.PATCH("/api/v1/admin/voucher-programs/{program_id}",{params:{path:{program_id:archive.id}},headers,body:{version:archive.version,archived:!archive.archived_at}}));setNotice("Đã cập nhật chương trình.");setEditing(undefined);
    }}><p>{archive.program_code} · {archive.name}</p><OpsNotice>Thao tác không thay thế quy tắc đã chốt của các đợt cũ. Chương trình lưu trữ không được phát hành đợt mới.</OpsNotice></OperationDialog>}
  </>;
}
