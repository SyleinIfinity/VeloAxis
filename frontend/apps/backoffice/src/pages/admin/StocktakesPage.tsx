import { Stocktakes } from "../../features/inventory/components/Stocktakes";
import "../../layouts/admin/stocktakes.css";

export function StocktakesPage() {
  return (
    <>
      <div className="admin-page-header">
        <h1>Kiểm kê kho</h1>
      </div>
      <Stocktakes />
    </>
  );
}
