import { useEffect, useState } from "react";
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from "react-router";
import { isLocalCatalog } from "../../features/catalog/api/repository";
import { useAuth } from "../../features/auth/AuthContext";
import { useAdminStore } from "../../features/admin/store/AdminStore";
import { AdminIcon } from "../../features/admin/components/AdminUI";

const sessionKey = "veloaxis.admin.preview.session";
const navItems = [
  { to: "/admin", label: "Tổng quan", icon: "grid", end: true },
  { to: "/admin/categories", label: "Danh mục", icon: "layers" },
  { to: "/admin/brands", label: "Thương hiệu", icon: "tag" },
  { to: "/admin/products", label: "Sản phẩm", icon: "bike" },
  { to: "/admin/orders", label: "Đơn hàng", icon: "shopping" },
  { to: "/admin/assistant", label: "Trợ lý AI", icon: "chat" },
];

function AccessDenied() {
  return <div className="admin-access-state"><div className="admin-access-symbol"><AdminIcon name="alert" size={30} /></div><span className="admin-eyebrow">403 · KHÔNG ĐỦ QUYỀN</span><h1>Bạn chưa được cấp quyền quản trị</h1><p>Tài khoản hiện tại không có quyền truy cập khu vực này. Hãy liên hệ người quản lý cửa hàng để được cấp quyền phù hợp.</p><Link className="admin-button primary" to="/">Về cửa hàng</Link></div>;
}

export function AdminLayout() {
  const { user, isLoading, logout } = useAuth();
  const { resetDemo, orders } = useAdminStore();
  const attentionCount = orders.filter((order) => order.status === "PENDING_PAYMENT" || order.payment_status === "REVIEW_REQUIRED").length;
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const isDenied = new URLSearchParams(location.search).get("access") === "denied";
  const current = navItems.find((item) => item.end ? location.pathname === item.to : location.pathname.startsWith(item.to));

  useEffect(() => {
    if (user) sessionStorage.setItem(sessionKey, "active");
  }, [user]);

  useEffect(() => {
    setMobileOpen(false);
    setAccountOpen(false);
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
    const expired = sessionStorage.getItem(sessionKey) === "active";
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}`, reason: expired ? "expired" : "required" }} />;
  }
  if (user.role !== "ADMIN") {
    return <div className="admin-denied-wrap"><AccessDenied /></div>;
  }
  if (isDenied) return <div className="admin-denied-wrap"><AccessDenied /><button className="admin-button" onClick={() => navigate("/admin", { replace: true })}>Quay lại quản trị</button></div>;

  const displayName = user.full_name || user.username;

  async function handleLogout() {
    sessionStorage.removeItem(sessionKey);
    await logout();
    navigate("/login", { replace: true, state: { from: "/admin" } });
  }

  return (
    <div className="admin-shell">
      {mobileOpen && <button className="admin-mobile-scrim" aria-label="Đóng menu" onClick={() => setMobileOpen(false)} />}
      <aside className={`admin-sidebar${mobileOpen ? " open" : ""}`} aria-label="Điều hướng quản trị">
        <div className="admin-brand-lockup"><Link to="/" className="admin-brand-mark" aria-label="VeloAxis"><img src="/media/brand/veloaxis.svg" alt="" /></Link><div><strong>VELOAXIS</strong><span>QUẢN TRỊ CỬA HÀNG</span></div><button className="admin-icon-button admin-sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Đóng menu"><AdminIcon name="close" /></button></div>
        <div className="admin-nav-caption">KHÔNG GIAN LÀM VIỆC</div>
        <nav className="admin-nav">
          {navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `admin-nav-link${isActive ? " active" : ""}`}><AdminIcon name={item.icon} /><span>{item.label}</span>{item.to === "/admin/orders" && attentionCount > 0 && <b>{attentionCount}</b>}</NavLink>)}
        </nav>
        <div className="admin-sidebar-bottom"><div className="admin-demo-note"><span className="admin-demo-dot" /><div><strong>{isLocalCatalog ? "Chế độ xem trước" : "Catalog đã kết nối API"}</strong><small>{isLocalCatalog ? "Dữ liệu mẫu local" : "Đơn hàng đang dùng dữ liệu mẫu"}</small></div></div><Link to="/" className="admin-store-link"><AdminIcon name="back" size={16} /> Quay về cửa hàng</Link></div>
      </aside>
      <div className="admin-main-column">
        <header className="admin-topbar">
          <div className="admin-topbar-left"><button className="admin-icon-button admin-mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Mở menu"><AdminIcon name="menu" /></button><div className="admin-breadcrumb"><span>Quản trị</span><AdminIcon name="chevron" size={14} /><strong>{current?.label ?? (location.pathname.includes("/products/") ? "Chi tiết sản phẩm" : location.pathname.includes("/orders/") ? "Chi tiết đơn hàng" : "Chi tiết")}</strong></div></div>
          <div className="admin-topbar-actions"><span className="admin-topbar-date">{new Intl.DateTimeFormat("vi-VN", { dateStyle: "full", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date())}</span><Link className="admin-icon-button admin-notification" to="/admin/orders" aria-label={`Xem đơn hàng cần xử lý: ${attentionCount}`} title="Đơn hàng cần xử lý"><AdminIcon name="bell" />{attentionCount > 0 && <i />}</Link><div className="admin-account-menu"><button className="admin-account-trigger" onClick={() => setAccountOpen((open) => !open)} aria-expanded={accountOpen}><span className="admin-avatar">{displayName.slice(0, 1).toUpperCase()}</span><span className="admin-account-copy"><strong>{displayName}</strong><small>Quản trị viên</small></span><AdminIcon name="down" size={14} /></button>{accountOpen && <div className="admin-account-dropdown"><div className="admin-account-detail"><strong>{displayName}</strong><small>{user.email ?? user.username}</small></div><button onClick={() => { setAccountOpen(false); navigate("/admin?access=denied"); }}>Xem trạng thái thiếu quyền</button><button onClick={() => { resetDemo(); setAccountOpen(false); }}>Đặt lại dữ liệu mẫu</button><button className="danger-text" onClick={() => void handleLogout()}><AdminIcon name="logout" size={15} /> Đăng xuất</button></div>}</div></div>
        </header>
        <main className="admin-content"><Outlet /></main>
        <footer className="admin-footer"><span>VeloAxis Admin</span><span>Bản xem trước · Dữ liệu được lưu trong phiên trình duyệt</span></footer>
      </div>
    </div>
  );
}
