import { Route, Routes } from "react-router";
import { AdminProvider } from "../features/admin/store/AdminStore";
import { AdminLayout } from "../layouts/admin/AdminLayout";
import {
  AssistantPage,
  BrandsPage,
  CategoriesPage,
  DashboardPage,
  OrderDetailPage,
  OrdersPage,
  ProductsPage,
} from "../pages/admin/AdminPages";
import { AdminNotFound } from "../pages/admin/AdminNotFound";
import { ProductFormPage } from "../pages/admin/ProductFormPage";

export default function AdminRoutes() {
  return (
    <AdminProvider>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="brands" element={<BrandsPage />} />
          <Route path="products" element={<ProductsPage />} />
          <Route path="products/new" element={<ProductFormPage />} />
          <Route path="products/:id" element={<ProductFormPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>
      </Routes>
    </AdminProvider>
  );
}
