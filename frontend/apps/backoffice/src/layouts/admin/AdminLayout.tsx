import { storefrontUrl } from "../../app/config";
import { useEffect, useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from "react-router";
import { useInternalAuth } from "../../features/auth/InternalAuthContext";
import { AdminIcon } from "../../features/admin/components/AdminUI";
import "./admin.css";

const navItems = [
  { to: "/admin", label: "Tổng quan", icon: "grid", end: true },
  { to: "/admin/categories", label: "Danh mục", icon: "layers" },
  { to: "/admin/brands", label: "Thương hiệu", icon: "tag" },
  { to: "/admin/products", label: "Sản phẩm & Kho", icon: "bike" },
  { to: "/admin/stocktakes", label: "Kiểm kê kho", icon: "package" },
  { to: "/admin/orders", label: "Đơn hàng", icon: "shopping" },
  { to: "/admin/vouchers", label: "Khuyến mãi Voucher", icon: "tag" },
  { to: "/admin/staff", label: "Nhân sự & Yêu cầu", icon: "layers" },
  { to: "/admin/assistant", label: "Trợ lý AI", icon: "chat" },
  { to: "/admin/support", label: "Điều phối tư vấn", icon: "chat" },
];

function AccessDenied() {
  return (
    <div className="admin-access-state">
      <div className="admin-access-symbol">
        <AdminIcon name="alert" size={30} />
      </div>
      <span className="admin-eyebrow">403 · KHÔNG ĐỦ QUYỀN</span>
      <h1>Bạn chưa được cấp quyền quản trị</h1>
      <p>
        Khu vực này yêu cầu tài khoản Quản trị viên (ADMIN). Nhân viên vận hành
        vui lòng dùng cổng Staff.
      </p>
      <div style={{ display: "flex", gap: "10px" }}>
        <a className="admin-button primary" href={storefrontUrl}>
          Về cửa hàng
        </a>
        <Link className="admin-button" to="/staff">
          Cổng Staff
        </Link>
      </div>
    </div>
  );
}

export function AdminLayout() {
  const { internalUser: user, isLoading, logout } = useInternalAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  if (isLoading) {
    return (
      <div className="admin-access-state" role="status">
        <span className="admin-eyebrow">VELOAXIS ADMIN</span>
        <p>Đang kiểm tra phiên đăng nhập...</p>
      </div>
    );
  }
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    );
  }
  if (user.role !== "ADMIN") {
    return (
      <div className="admin-denied-wrap">
        <AccessDenied />
      </div>
    );
  }

  const displayName = user.full_name || user.username;
  const current = navItems.find((item) =>
    item.end
      ? location.pathname === item.to
      : location.pathname.startsWith(item.to),
  );

  async function handleLogout() {
    await logout();
    navigate("/login", { replace: true, state: { from: "/admin" } });
  }

  return (
    <div className="admin-shell">
      {mobileOpen && (
        <button
          className="admin-mobile-scrim"
          aria-label="Đóng menu"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <aside
        className={`admin-sidebar${mobileOpen ? " open" : ""}`}
        aria-label="Điều hướng quản trị"
      >
        <div className="admin-brand-lockup">
          <Link to="/" className="admin-brand-mark" aria-label="VeloAxis">
            <img src="/media/brand/veloaxis.svg" alt="" />
          </Link>
          <div>
            <strong>VELOAXIS</strong>
            <span>Quản trị cửa hàng</span>
          </div>
          <button
            className="admin-icon-button admin-sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Đóng menu"
          >
            <AdminIcon name="close" />
          </button>
        </div>
        <div className="admin-nav-caption">QUẢN TRỊ HỆ THỐNG</div>
        <nav className="admin-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `admin-nav-link${isActive ? " active" : ""}`
              }
            >
              <AdminIcon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-demo-note">
            <span className="admin-demo-dot" style={{ background: "#10b981" }} />
            <div>
              <strong>Quản trị viên</strong>
              <small>{user.employee_code}</small>
            </div>
          </div>
          <a href={storefrontUrl} className="admin-store-link">
            <AdminIcon name="back" size={16} /> Quay về cửa hàng
          </a>
        </div>
      </aside>
      <div className="admin-main-column">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              className="admin-icon-button admin-mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Mở menu"
            >
              <AdminIcon name="menu" />
            </button>
            <div className="admin-breadcrumb">
              <span>Quản trị</span>
              <AdminIcon name="chevron" size={14} />
              <strong>{current?.label ?? "Chi tiết"}</strong>
            </div>
          </div>
          <div className="admin-topbar-actions">
            <span style={{ fontSize: "0.85rem", color: "#374151" }}>
              {displayName} (<code>{user.employee_code}</code>)
            </span>
            <button
              type="button"
              className="admin-button"
              onClick={() => void handleLogout()}
            >
              Đăng xuất
            </button>
          </div>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
        <footer className="admin-footer">
          <span>VeloAxis Admin</span>
          <Link to="/staff">Không gian vận hành</Link>
        </footer>
      </div>
    </div>
  );
}
