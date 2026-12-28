import { money } from "@veloaxis/utils";
import { orders } from "../../features/staff/api";
import { StaffPanel } from "../../features/staff/StaffPanel";

export function OrdersPanel() {
  return (
    <StaffPanel
      title="Đơn hàng được phân công"
      resource="orders"
      load={orders}
      empty="Chưa có đơn hàng được phân công."
    >
      {(rows) => (
        <ul>
          {rows.map((order) => (
            <li key={order.id}>
              <div>
                <strong>{order.number}</strong>
                <p>
                  {order.recipient.full_name} · {order.recipient.phone}
                </p>
              </div>
              <span>{order.status}</span>
              <strong>{money(order.total)}</strong>
            </li>
          ))}
        </ul>
      )}
    </StaffPanel>
  );
}
