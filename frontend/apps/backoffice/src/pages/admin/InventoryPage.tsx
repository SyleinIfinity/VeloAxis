import { useNavigate, useParams, useSearchParams } from "react-router";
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
