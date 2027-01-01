import { SupportDesk } from "../features/support/SupportDesk";
import { Navigate, Route, Routes } from "react-router";
import { AdminLayout } from "../layouts/admin/AdminLayout";
import { AdminNotFound } from "../pages/admin/AdminNotFound";
import { AssistantPage } from "../pages/admin/AssistantPage";
import { CatalogProducts } from "../pages/admin/CatalogProducts";
import { CatalogTaxonomy } from "../pages/admin/CatalogTaxonomy";
import { DashboardPage } from "../pages/admin/DashboardPage";
import { CustomersPage } from "../pages/admin/CustomersPage";
import { OrdersPage } from "../pages/admin/OrdersPage";
import { StaffPage } from "../pages/admin/StaffPage";
import { InventoryPage } from "../pages/admin/InventoryPage";
import { VouchersPage } from "../pages/admin/VouchersPage";
import "../features/admin/catalog/catalog-admin.css";

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route path="catalog" element={<CatalogTaxonomy />} />
        <Route path="categories" element={<Navigate to="/admin/catalog?tab=categories" replace />} />
        <Route path="brands" element={<Navigate to="/admin/catalog?tab=brands" replace />} />
        <Route path="products/:id?" element={<CatalogProducts />} />
        <Route path="inventory" element={<InventoryPage />} />
        <Route path="inventory/stocktakes/:id" element={<InventoryPage />} />
        <Route path="stocktakes" element={<Navigate to="/admin/inventory?tab=stocktakes" replace />} />
        <Route path="orders/:id?" element={<OrdersPage />} />
        <Route path="customers/:id?" element={<CustomersPage />} />
        <Route path="vouchers" element={<VouchersPage />} />
        <Route path="staff" element={<StaffPage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="support" element={<SupportDesk />} />
        <Route path="*" element={<AdminNotFound />} />
      </Route>
    </Routes>
  );
}
