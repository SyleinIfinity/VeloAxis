import {SupportDesk} from "../features/support/SupportDesk";
import { Route, Routes } from "react-router";
import { AdminLayout } from "../layouts/admin/AdminLayout";
import { AdminNotFound } from "../pages/admin/AdminNotFound";
import { AssistantPage } from "../pages/admin/AssistantPage";
import {
  CatalogProductForm,
  CatalogProducts,
} from "../pages/admin/CatalogProducts";
import { CatalogTaxonomy } from "../pages/admin/CatalogTaxonomy";
import { DashboardPage } from "../pages/admin/DashboardPage";
import { CustomersPage } from "../pages/admin/CustomersPage";
import { OrdersPage } from "../pages/admin/OrdersPage";
import { StaffPage } from "../pages/admin/StaffPage";
import { StocktakesPage } from "../pages/admin/StocktakesPage";
import { VouchersPage } from "../pages/admin/VouchersPage";
import "../features/admin/catalog/catalog-admin.css";

export default function AdminRoutes() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<DashboardPage />} />
        <Route
          path="categories"
          element={<CatalogTaxonomy key="categories" category />}
        />
        <Route
          path="brands"
          element={<CatalogTaxonomy key="brands" category={false} />}
        />
        <Route path="products" element={<CatalogProducts />} />
        <Route path="products/new" element={<CatalogProductForm />} />
        <Route path="products/:id" element={<CatalogProductForm />} />
        <Route path="stocktakes" element={<StocktakesPage />} />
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
