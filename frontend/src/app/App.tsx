import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router";
import { AuthProvider } from "../features/auth/AuthContext";
import { isLocalOrders } from "../features/orders/api/repository";
import { AccountLayout } from "../layouts/AccountLayout";
import { AuthLayout } from "../layouts/AuthLayout";
import { StorefrontLayout } from "../layouts/StorefrontLayout";
import { AccountPage } from "../pages/account/AccountPage";
import { AddressesPage } from "../pages/account/AddressesPage";
import { FavoritesPage } from "../pages/account/FavoritesPage";
import { OrderDetailPage } from "../pages/account/OrderDetailPage";
import { OrdersPage } from "../pages/account/OrdersPage";
import { OrderTrackingPage } from "../pages/account/OrderTrackingPage";
import "../features/account/account-modules.css";
import { ForgotPasswordPage, ResetPasswordPage } from "../pages/auth/RecoveryPages";
import "../features/auth/security.css";
import { LoginPage } from "../pages/auth/LoginPage";
import { RegisterPage } from "../pages/auth/RegisterPage";
import { CheckoutPage } from "../pages/checkout/CheckoutPage";
import { CheckoutResultPage } from "../pages/checkout/CheckoutResultPage";
import { MockPaymentPage } from "../pages/checkout/MockPaymentPage";
import { CatalogPage } from "../pages/storefront/CatalogPage";
import { HomePage } from "../pages/storefront/HomePage";
import { ProductDetailPage } from "../pages/storefront/ProductDetailPage";
import { NotFound } from "../shared/ui/States";
import { PromotionsPage } from "../pages/storefront/PromotionsPage";
import { VouchersPage } from "../pages/account/VouchersPage";

const AdminRoutes = lazy(() => import("./AdminRoutes"));

const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
});

export function App() {
  return (
    <QueryClientProvider client={client}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<StorefrontLayout />}>
              <Route index element={<HomePage />} />
              <Route path="products" element={<CatalogPage />} />
              <Route path="products/:slug" element={<ProductDetailPage />} />
              <Route path="promotions" element={<PromotionsPage />} />
              <Route path="khuyen-mai" element={<PromotionsPage />} />
              <Route element={<AuthLayout />}>
                <Route path="forgot-password" element={<ForgotPasswordPage />} />
                <Route path="reset-password" element={<ResetPasswordPage />} />
                <Route path="login" element={<LoginPage />} />
                <Route path="register" element={<RegisterPage />} />
              </Route>
              <Route path="account" element={<AccountLayout />}>
                <Route index element={<AccountPage />} />
                <Route path="address" element={<AddressesPage />} />
                <Route path="orders" element={<OrdersPage />} />
                <Route path="orders/:id" element={<OrderDetailPage />} />
                <Route
                  path="orders/:id/tracking"
                  element={<OrderTrackingPage />}
                />
                <Route path="favorites" element={<FavoritesPage />} />
                <Route path="vouchers" element={<VouchersPage />} />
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
                  fallback={
                    <div role="status">Đang tải khu vực quản trị...</div>
                  }
                >
                  <AdminRoutes />
                </Suspense>
              }
            />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  );
}
