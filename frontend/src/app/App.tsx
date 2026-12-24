import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import {
  isLocalAccount,
  LocalAccountProvider,
} from "../features/auth/LocalAccount";
import { isLocalOrders } from "../features/orders/api/repository";
import { AccountLayout } from "../layouts/AccountLayout";
import { AuthLayout } from "../layouts/AuthLayout";
import { StorefrontLayout } from "../layouts/StorefrontLayout";
import { AccountPage } from "../pages/account/AccountPage";
import { OrderDetailPage as AccountOrderDetailPage } from "../pages/account/OrderDetailPage";
import { OrdersPage as AccountOrdersPage } from "../pages/account/OrdersPage";
import { CheckoutPage } from "../pages/checkout/CheckoutPage";
import { CheckoutResultPage } from "../pages/checkout/CheckoutResultPage";
import { MockPaymentPage } from "../pages/checkout/MockPaymentPage";
import { LoginPage } from "../pages/auth/LoginPage";
import { RegisterPage } from "../pages/auth/RegisterPage";
import { CatalogPage } from "../pages/storefront/CatalogPage";
import { HomePage } from "../pages/storefront/HomePage";
import { ProductDetailPage } from "../pages/storefront/ProductDetailPage";
import { NotFound } from "../shared/ui/States";

const AdminRoutes = lazy(() => import("./AdminRoutes"));

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
});

export function App() {
  return (
    <QueryClientProvider client={client}>
      <LocalAccountProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<StorefrontLayout />}>
              <Route index element={<HomePage />} />
              <Route path="products" element={<CatalogPage />} />
              <Route path="products/:slug" element={<ProductDetailPage />} />
              <Route element={<AuthLayout />}>
                <Route path="login" element={<LoginPage />} />
                {isLocalAccount && (
                  <Route path="register" element={<RegisterPage />} />
                )}
              </Route>
              <Route path="account" element={<AccountLayout />}>
                <Route index element={<AccountPage />} />
                <Route path="orders" element={<AccountOrdersPage />} />
                <Route path="orders/:id" element={<AccountOrderDetailPage />} />
              </Route>
              <Route path="checkout" element={<CheckoutPage />} />
              <Route
                path="checkout/result/:id"
                element={<CheckoutResultPage />}
              />
              {isLocalOrders && (
                <Route
                  path="checkout/mock-payment/:id"
                  element={<MockPaymentPage />}
                />
              )}
              <Route path="*" element={<NotFound />} />
            </Route>
            <Route
              path="admin/*"
              element={
                <Suspense
                  fallback={<div role="status">Đang tải khu vực quản trị...</div>}
                >
                  <AdminRoutes />
                </Suspense>
              }
            />
          </Routes>
        </BrowserRouter>
      </LocalAccountProvider>
    </QueryClientProvider>
  );
}
