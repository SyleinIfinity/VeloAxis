import {SupportDesk} from "../../features/support/SupportDesk";
import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { Loading } from "@veloaxis/ui/States";
import { useInternalAuth } from "../../features/auth/InternalAuthContext";
import { Stocktakes } from "../../features/inventory/components/Stocktakes";
import { OrdersPanel } from "./OrdersPanel";
import { InventoryPanel } from "./InventoryPanel";
import { VouchersPanel } from "./VouchersPanel";
import "../../layouts/staff/staff.css";
import "../../layouts/staff/stocktakes.css";

const tabs = [
  { label: "Đơn được phân công", Panel: OrdersPanel },
  { label: "Tra cứu tồn kho", Panel: InventoryPanel },
  { label: "Kiểm kê kho", Panel: Stocktakes, staffOnly: true },
  { label: "Voucher phụ trách", Panel: VouchersPanel },
  { label: "Tư vấn trực tiếp", Panel: SupportDesk, staffOnly: true },
];

export function StaffPortalPage() {
  const { internalUser: user, isLoading, logout } = useInternalAuth();
  const [tab, setTab] = useState(0);
  const [openedCounts, setOpenedCounts] = useState(false);
  useEffect(() => {
    document.title = "Không gian vận hành | VeloAxis";
  }, []);
  if (isLoading) return <Loading label="Đang kiểm tra phiên" />;
  if (!user) return <Navigate to="/login" state={{ from: "/staff" }} replace />;
  if (user.role !== "STAFF" && user.role !== "ADMIN")
    return <p role="alert">Bạn không có quyền vận hành.</p>;
  const visibleTabs = tabs.filter((item) => !item.staffOnly || user.role === "STAFF");
  const { Panel } = visibleTabs[tab] ?? visibleTabs[0]!;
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
        {visibleTabs.map(({ label, Panel: Target }, i) => (
          <button
            key={label}
            aria-pressed={i === tab}
            onClick={() => {
              if (Target === Stocktakes) setOpenedCounts(true);
              setTab(i);
            }}
          >
            {label}
          </button>
        ))}
      </nav>
      {/* Keep unsent counts in this session when Staff looks up stock or reports a discrepancy. */}
      {openedCounts && user.role === "STAFF" && (
        <div hidden={Panel !== Stocktakes}>
          <Stocktakes key={user.employee_code} />
        </div>
      )}
      {Panel !== Stocktakes && <Panel key={user.employee_code} />}
    </main>
  );
}
