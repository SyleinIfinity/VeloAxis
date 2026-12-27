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
import {
  CatalogProducts,
  CatalogProductForm,
} from "../pages/admin/CatalogProducts";
import { CatalogTaxonomy } from "../pages/admin/CatalogTaxonomy";
import { isLocalCatalog } from "../features/catalog/api/repository";
import "../features/admin/catalog/catalog-admin.css";

export default function AdminRoutes() {
  return (
    <AdminProvider>
      <Routes>
        <Route element={<AdminLayout />}>
          <Route index element={<DashboardPage />} />
          <Route
            path="categories"
            element={
              isLocalCatalog ? (
                <CategoriesPage />
              ) : (
                <CatalogTaxonomy key="categories" category />
              )
            }
          />
          <Route
            path="brands"
            element={
              isLocalCatalog ? (
                <BrandsPage />
              ) : (
                <CatalogTaxonomy key="brands" category={false} />
              )
            }
          />
          <Route
            path="products"
            element={isLocalCatalog ? <ProductsPage /> : <CatalogProducts />}
          />
          <Route
            path="products/new"
            element={
              isLocalCatalog ? <ProductFormPage /> : <CatalogProductForm />
            }
          />
          <Route
            path="products/:id"
            element={
              isLocalCatalog ? <ProductFormPage /> : <CatalogProductForm />
            }
          />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="assistant" element={<AssistantPage />} />
          <Route path="*" element={<AdminNotFound />} />
        </Route>
      </Routes>
    </AdminProvider>
  );
}
