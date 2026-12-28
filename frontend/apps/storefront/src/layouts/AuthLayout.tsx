import { Outlet } from "react-router";

export function AuthLayout() {
  return (
    <div className="auth-layout">
      <div className="auth-image" aria-hidden="true" />
      <div className="auth-main">
        <Outlet />
      </div>
    </div>
  );
}
