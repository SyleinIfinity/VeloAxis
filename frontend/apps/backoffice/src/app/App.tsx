import { lazy, Suspense, useEffect, type ReactNode } from "react";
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

// On an actual identity/role switch, leave the old workspace. Direct visits
// to an unauthorized route still show its existing access-denied page.
function SessionRedirect({ children }: { children: ReactNode }) {
  const { sessionDestination, acknowledgeDestination } = useInternalAuth();
  const { pathname, search } = useLocation();
  const arrived = pathname === sessionDestination && !search;
  useEffect(() => {
    if (sessionDestination && arrived) acknowledgeDestination();
  }, [sessionDestination, arrived, acknowledgeDestination]);
  if (sessionDestination && !arrived) return <Navigate to={sessionDestination} replace state={null} />;
  return children;
}

export function App() {
  return (
    <InternalAuthProvider>
      <BrowserRouter>
        <SessionRedirect>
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
        </SessionRedirect>
      </BrowserRouter>
    </InternalAuthProvider>
  );
}
