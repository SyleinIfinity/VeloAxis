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
import { IssuesPage } from "../pages/admin/IssuesPage";
import { EmailOutboxPage } from "../pages/admin/EmailOutboxPage";
import { AuditLogsPage } from "../pages/admin/AuditLogsPage";
import { ReportsPage } from "../pages/admin/ReportsPage";
import { VouchersPage } from "../pages/admin/VouchersPage";
import "../features/admin/catalog/catalog-admin.css";
import "../features/admin/operations/operations-admin.css";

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
        <Route path="vouchers/programs/:id" element={<VouchersPage detailType="programs" />} />
        <Route path="vouchers/releases/:id" element={<VouchersPage detailType="releases" />} />
        <Route path="staff/:id?" element={<StaffPage />} />
        <Route path="issues/:id?" element={<IssuesPage />} />
        <Route path="email-outbox/:id?" element={<EmailOutboxPage />} />
        <Route path="audit-logs" element={<AuditLogsPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="assistant" element={<AssistantPage />} />
        <Route path="support" element={<SupportDesk />} />
        <Route path="*" element={<AdminNotFound />} />
      </Route>
    </Routes>
  );
}
