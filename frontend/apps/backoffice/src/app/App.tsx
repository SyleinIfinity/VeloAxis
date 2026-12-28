import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes, useLocation } from "react-router";
import { InternalAuthProvider, useInternalAuth } from "../features/auth/InternalAuthContext";
import { OfficeAuthLayout } from "../layouts/OfficeAuthLayout";
import {
  InternalForgotPasswordPage,
  InternalLoginPage,
  InternalResetPasswordPage,
} from "../pages/auth/InternalAuthPages";
import { StaffActivatePage } from "../pages/auth/StaffActivatePage";
import { StaffPortalPage } from "../pages/staff/StaffPortalPage";

const AdminRoutes = lazy(() => import("./AdminRoutes"));
const client = new QueryClient({
  defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
});

function Workspace() {
  const { internalUser, isLoading } = useInternalAuth();
  if (isLoading) return <p className="office-loading" role="status">Đang kiểm tra phiên…</p>;
  if (!internalUser) return <Navigate to="/login" replace />;
  return <Navigate to={internalUser.role === "ADMIN" ? "/admin" : "/staff"} replace />;
}

function LegacyAuth({ to }: { to: string }) {
  const { search } = useLocation();
  return <Navigate replace to={{ pathname: to, search }} />;
}

export function App() {
  return (
    <QueryClientProvider client={client}>
      <InternalAuthProvider>
        <BrowserRouter>
          <Routes>
            <Route index element={<Workspace />} />
            <Route element={<OfficeAuthLayout />}>
              <Route path="login" element={<InternalLoginPage />} />
              <Route path="forgot-password" element={<InternalForgotPasswordPage />} />
              <Route path="reset-password" element={<InternalResetPasswordPage />} />
              <Route path="staff/activate" element={<StaffActivatePage />} />
              <Route path="*" element={
                <section className="auth-card">
                  <h1>Không tìm thấy trang</h1>
                  <Link className="auth-back" to="/">Về trang làm việc</Link>
                </section>
              } />
            </Route>
            <Route path="internal/login" element={<LegacyAuth to="/login" />} />
            <Route path="internal/forgot-password" element={<LegacyAuth to="/forgot-password" />} />
            <Route path="internal/reset-password" element={<LegacyAuth to="/reset-password" />} />
            <Route path="staff" element={<StaffPortalPage />} />
            <Route path="admin/*" element={
              <Suspense fallback={<p className="office-loading" role="status">Đang tải trang quản trị…</p>}>
                <AdminRoutes />
              </Suspense>
            } />
          </Routes>
        </BrowserRouter>
      </InternalAuthProvider>
    </QueryClientProvider>
  );
}
