import { useEffect } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { useAdminList } from "../../features/admin/components/AdminMasterDetail";
import { PageHeader } from "../../features/admin/components/AdminUI";
import {
  InventoryStock,
  Movements,
} from "../../features/inventory/components/AdminInventory";
import { Stocktakes } from "../../features/inventory/components/Stocktakes";
import "../../layouts/admin/stocktakes.css";

export function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const { id } = useParams();
  const navigate = useNavigate();
  const location=useLocation();
  const {update}=useAdminList("inventory-stock");
  const from=(location.state as {fromOperations?:unknown}|null)?.fromOperations;
  const back=typeof from==="string" && /^\/admin\/issues\/[a-zA-Z0-9-]+(?:\?[^#]*)?$/.test(from)?from:undefined;
  useEffect(()=>{
    if(!["q","stock_status","threshold"].some(key=>params.has(key)))return;
    const status=params.get("stock_status")??"";
    const threshold=Number(params.get("threshold")??3);
    update({q:params.get("q")??"",status:["LOW_STOCK","OUT_OF_STOCK","IN_STOCK"].includes(status)?status:"",threshold:Number.isInteger(threshold)&&threshold>=1&&threshold<=2147483647?threshold:3,page:1,scroll:0});
    const next=new URLSearchParams(params);
    ["q","stock_status","threshold"].forEach(key=>next.delete(key));
    setParams(next,{replace:true,state:location.state});
  },[params,setParams,update,location.state]);
  const tab = id
    ? "stocktakes"
    : params.get("tab") === "stocktakes"
      ? "stocktakes"
      : params.get("tab") === "movements"
        ? "movements"
        : "stock";
  function setTab(value: string) {
    navigate("/admin/inventory?tab=" + value);
  }
  return (
    <>
      <PageHeader title="Kho hàng" description="" />
      {back&&<Link className="admin-button" to={back}>← Quay lại sự cố</Link>}
      <nav className="catalog-tabs" aria-label="Kho hàng">
        {(
          [
            ["stock", "Tồn kho"],
            ["stocktakes", "Kiểm kê kho"],
            ["movements", "Biến động"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            className={"admin-button " + (tab === key ? "primary" : "")}
            aria-pressed={tab === key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "stock" ? (
        <InventoryStock
          selectedId={params.get("variant")}
          linkSku={params.get("sku")}
          onSelect={(row) =>
            setParams(
              row
                ? { tab: "stock", variant: row.variant_id, sku: row.sku }
                : { tab: "stock" },
            )
          }
        />
      ) : tab === "stocktakes" ? (
        <Stocktakes
          key={params.get("code") ?? "list"}
          selectedId={id}
          initialCode={params.get("code") ?? undefined}
          onSelect={(next) =>
            navigate(
              next
                ? "/admin/inventory/stocktakes/" + encodeURIComponent(next)
                : "/admin/inventory?tab=stocktakes",
            )
          }
        />
      ) : (
        <Movements />
      )}
    </>
  );
}
