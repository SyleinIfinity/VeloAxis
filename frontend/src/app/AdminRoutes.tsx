import { Navigate, Route, Routes } from "react-router";
import { AdminProvider } from "../features/admin/store/AdminStore";
import { AdminLayout } from "../layouts/admin/AdminLayout";
import {
  AssistantPage,
  CatalogManagementPage,
  DashboardPage,
  OrderDetailPage,
  OrdersPage,
} from "../pages/admin/AdminPages";
import { AdminNotFound } from "../pages/admin/AdminNotFound";
import { ProductsPage } from "../pages/admin/ProductManagementPage";

export default function AdminRoutes() {
  return (
    <AdminProvider>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="catalog" element={<CatalogManagementPage />} />
          <Route path="categories" element={<Navigate to="/admin/catalog?tab=categories" replace />} />
          <Route path="brands" element={<Navigate to="/admin/catalog?tab=brands" replace />} />
          <Route path="products/*" element={<ProductsPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>
      </Routes>
    </AdminProvider>
  );
}
