import { Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { useLocalAccount } from "../features/auth/LocalAccount";
import "./account.css";

export function AccountLayout() {
  const { profile, signOut } = useLocalAccount();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();

  if (!profile)
    return <Navigate to="/login" state={{ from: pathname + search }} replace />;

  function logout() {
    signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="account-page">
      <div className="container account-layout">
        <nav className="account-menu" aria-label="Menu tài khoản">
          <NavLink to="/account" end>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="7" r="4" />
              <path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2" />
            </svg>
            Thông tin cá nhân
          </NavLink>
          <NavLink to="/account/orders">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5" />
            </svg>
            Đơn hàng của tôi
          </NavLink>
          <button type="button" onClick={logout}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M10 3H4v18h6M9 12h12m-5-5 5 5-5 5" />
            </svg>
            Đăng xuất
          </button>
        </nav>
        <div className="account-content" key={profile.id}>
          <Outlet context={profile} />
        </div>
      </div>
    </div>
  );
}
