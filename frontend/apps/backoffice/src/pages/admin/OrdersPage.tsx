import { CardLayout } from "../../shared/components/CardLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { api, extractApiError, mutationHeaders } from "@veloaxis/api-client";
import { ErrorState, Loading } from "@veloaxis/ui/States";
import { money } from "@veloaxis/utils";

const nextOf: Record<string, "PREPARING" | "SHIPPING" | "COMPLETED" | undefined> =
  {
    CONFIRMED: "PREPARING",
    PREPARING: "SHIPPING",
    SHIPPING: "COMPLETED",
  };

export function OrdersPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [msg, setMsg] = useState("");

  const ordersQ = useQuery({
    queryKey: ["admin", "orders", statusFilter],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/v1/admin/orders", {
        params: {
          query: {
            status: (statusFilter || undefined) as never,
            page: 1,
            page_size: 50,
          },
        },
        signal,
      });
      if (!data || !response.ok)
        throw extractApiError(error, response.status, "Chưa tải được đơn hàng.");
      return data;
    },
  });
  const staffQ = useQuery({
    queryKey: ["admin", "staff-active"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/v1/admin/staff", {
        params: { query: { status: "ACTIVE" } },
        signal,
      });
      if (!data || !response.ok)
        throw extractApiError(error, response.status, "Chưa tải được nhân viên.");
      return data.items;
    },
  });

  async function assign(orderId: string, version: number, staffId: string) {
    setMsg("");
    const { response, error } = await api.PATCH(
      "/api/v1/admin/orders/{order_id}/assignment",
      {
        params: { path: { order_id: orderId } },
        headers: mutationHeaders,
        body: {
          staff_id: staffId || null,
          version,
          reason: "Admin phân công nhân viên xử lý đơn",
        },
      },
    );
    if (!response.ok) {
      setMsg(extractApiError(error, response.status, "Lỗi phân công").message);
      return;
    }
    setMsg("Đã cập nhật phân công nhân viên (đã ghi lịch sử C07).");
    void qc.invalidateQueries({ queryKey: ["admin", "orders"] });
  }

  async function advance(
    orderId: string,
    version: number,
    toStatus: "PREPARING" | "SHIPPING" | "COMPLETED",
  ) {
    setMsg("");
    const { response, error } = await api.POST(
      "/api/v1/admin/orders/{order_id}/transitions",
      {
        params: { path: { order_id: orderId } },
        headers: mutationHeaders,
        body: {
          to_status: toStatus,
          version,
          reason: `Admin chuyển trạng thái đơn sang ${toStatus}`,
        },
      },
    );
    if (!response.ok) {
      setMsg(
        extractApiError(error, response.status, "Lỗi chuyển trạng thái")
          .message,
      );
      return;
    }
    setMsg(`Đã chuyển đơn hàng sang ${toStatus}.`);
    void qc.invalidateQueries({ queryKey: ["admin", "orders"] });
  }

  return (
    <div className="backoffice-page-stack">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h1 style={{ margin: 0 }}>
          Quản lý Đơn hàng (VA-) &amp; Phân công Staff
        </h1>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          style={{
            padding: "8px 12px",
            borderRadius: "8px",
            border: "1px solid #d1d5db",
          }}
        >
          <option value="">Tất cả trạng thái</option>
          {[
            "PENDING_PAYMENT",
            "CONFIRMED",
            "PREPARING",
            "SHIPPING",
            "COMPLETED",
            "CANCELLED",
          ].map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>
      {msg && (
        <p
          style={{
            padding: "10px",
            background: "#eff6ff",
            borderRadius: "8px",
            margin: 0,
          }}
        >
          {msg}
        </p>
      )}
      <CardLayout className="admin-card">
        {ordersQ.isPending ? (
          <Loading label="Đang tải đơn hàng..." />
        ) : ordersQ.isError ? (
          <ErrorState retry={() => void ordersQ.refetch()} />
        ) : !ordersQ.data.items.length ? (
          <p style={{ color: "#6b7280" }}>Chưa có đơn hàng nào.</p>
        ) : (
          <table className="admin-operations-table">
            <thead>
              <tr>
                <th>Mã đơn</th>
                <th>Khách nhận</th>
                <th>Tổng / Giảm</th>
                <th>Trạng thái</th>
                <th>Phân công Staff</th>
                <th>Xử lý</th>
              </tr>
            </thead>
            <tbody>
              {ordersQ.data.items.map((o) => {
                const nxt = nextOf[o.status];
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.number}</strong>
                      <div style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                        {o.payment_method.toUpperCase()} · {o.payment_status}
                      </div>
                    </td>
                    <td>
                      {o.recipient.full_name}
                      <div style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                        {o.recipient.phone}
                      </div>
                    </td>
                    <td>
                      <strong>{money(o.total)}</strong>
                      {(o.discount_amount ?? 0) > 0 && (
                        <div style={{ fontSize: "0.76rem", color: "#059669" }}>
                          −{money(o.discount_amount ?? 0)}
                        </div>
                      )}
                    </td>
                    <td>
                      <code>{o.status}</code>
                    </td>
                    <td>
                      <select
                        value={o.assigned_staff_id ?? ""}
                        onChange={(e) =>
                          void assign(o.id, o.version ?? 1, e.target.value)
                        }
                        style={{
                          padding: "6px",
                          borderRadius: "6px",
                          border: "1px solid #d1d5db",
                        }}
                      >
                        <option value="">— Chưa phân công —</option>
                        {(staffQ.data ?? []).map((st) => (
                          <option key={st.id} value={st.id}>
                            {st.employee_code} · {st.full_name || st.username}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      {nxt && (
                        <button
                          type="button"
                          className="admin-button primary"
                          onClick={() => void advance(o.id, o.version ?? 1, nxt)}
                        >
                          → {nxt}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </CardLayout>
    </div>
  );
}
