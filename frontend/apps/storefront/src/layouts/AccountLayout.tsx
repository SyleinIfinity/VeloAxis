import { useState } from "react";
import {
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router";
import { useAuth } from "../features/auth/AuthContext";
import { Loading } from "../shared/ui/States";
import "./account.css";

export function AccountLayout() {
  const { user, isLoading, logout } = useAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  if (isLoading) {
    return (
      <div className="account-page">
        <div className="container account-layout">
          <Loading />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        state={loggingOut ? undefined : { from: pathname + search }}
        replace
      />
    );
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="account-page">
      <div className="container account-layout">
        <aside className="account-sidebar" aria-label="Hồ sơ cá nhân">
          <div className="account-sidebar-head">
            <span className="account-sidebar-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 20v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
              </svg>
            </span>
            <div>
              <span className="account-sidebar-title">Hồ sơ cá nhân</span>
              <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                <code>{user.customer_code}</code> · Khách hàng
              </div>
            </div>
          </div>

          <nav className="account-menu" aria-label="Menu tài khoản">
            <NavLink to="/account" end>
              Thông tin tài khoản
            </NavLink>
            <NavLink to="/account/address">Sổ địa chỉ</NavLink>
            {user.role === "CUSTOMER" && (
              <NavLink to="/account/vouchers">Voucher của tôi</NavLink>
            )}
            <NavLink to="/account/orders">Đơn hàng của tôi</NavLink>
            <NavLink to="/account/favorites">Sản phẩm yêu thích</NavLink>

            <div className="account-menu-divider" role="separator" />

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
            >
              {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
            </button>
          </nav>
        </aside>

        <div className="account-content" key={user.id}>
          <Outlet context={user} />
        </div>
      </div>
    </div>
  );
}
