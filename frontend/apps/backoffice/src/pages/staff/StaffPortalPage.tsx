import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { Loading } from "@veloaxis/ui/States";
import { useInternalAuth } from "../../features/auth/InternalAuthContext";
import { OrdersPanel } from "./OrdersPanel";
import { InventoryPanel } from "./InventoryPanel";
import { VouchersPanel } from "./VouchersPanel";
import "../../layouts/staff/staff.css";

const tabs = [
  { label: "Đơn được phân công", Panel: OrdersPanel },
  { label: "Tra cứu tồn kho", Panel: InventoryPanel },
  { label: "Voucher phụ trách", Panel: VouchersPanel },
];

export function StaffPortalPage() {
  const { internalUser: user, isLoading, logout } = useInternalAuth();
  const [tab, setTab] = useState(0);
  useEffect(() => {
    document.title = "Không gian vận hành | VeloAxis";
  }, []);
  if (isLoading) return <Loading label="Đang kiểm tra phiên" />;
  if (!user) return <Navigate to="/login" state={{ from: "/staff" }} replace />;
  if (user.role !== "STAFF" && user.role !== "ADMIN")
    return <p role="alert">Bạn không có quyền vận hành.</p>;
  const { Panel } = tabs[tab]!;
  return (
    <main className="staff-portal">
      <header>
        <div>
          <p>
            {user.full_name || user.username} · {user.employee_code}
          </p>
          <h1>Không gian vận hành</h1>
        </div>
        <div className="staff-actions">
          {user.role === "ADMIN" && <Link to="/admin">Vào Admin</Link>}
          <button onClick={() => void logout()}>Đăng xuất nội bộ</button>
        </div>
      </header>
      <nav aria-label="Công việc">
        {tabs.map(({ label }, i) => (
          <button
            key={label}
            aria-pressed={i === tab}
            onClick={() => setTab(i)}
          >
            {label}
          </button>
        ))}
      </nav>
      <Panel key={user.employee_code} />
    </main>
  );
}
