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
            <span className="account-sidebar-title">Hồ sơ cá nhân</span>
          </div>

          <nav className="account-menu" aria-label="Menu tài khoản">
            <NavLink to="/account" end>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="12" cy="7" r="4" />
                <path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" />
              </svg>
              Thông tin tài khoản
            </NavLink>
            <NavLink to="/account/address">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11z" />
                <circle cx="12" cy="10" r="2.5" />
              </svg>
              Sổ địa chỉ
            </NavLink>
            <NavLink to="/account/orders">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5" />
              </svg>
              Đơn hàng của tôi
            </NavLink>
            <NavLink to="/account/favorites">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 20.5 4.9 13.7a4.9 4.9 0 0 1 6.9-7L12 7l.2-.3a4.9 4.9 0 0 1 6.9 7z" />
              </svg>
              Sản phẩm yêu thích
            </NavLink>

            {user.role === "CUSTOMER" && (
              <NavLink to="/account/vouchers">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4V5zM15 5v14" />
                </svg>
                Voucher của tôi
              </NavLink>
            )}
            <div className="account-menu-divider" role="separator" />

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={loggingOut}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M10 3H4v18h6M9 12h12m-5-5 5 5-5 5" />
              </svg>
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
