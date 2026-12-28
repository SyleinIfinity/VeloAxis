import { CardLayout } from "../../shared/components/CardLayout";
import { useQuery } from "@tanstack/react-query";
import { api, extractApiError } from "@veloaxis/api-client";
import { ErrorState, Loading } from "@veloaxis/ui/States";
import { money } from "@veloaxis/utils";

export function DashboardPage() {
  const summaryQ = useQuery({
    queryKey: ["admin", "summary"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET(
        "/api/v1/admin/reports/summary",
        { signal },
      );
      if (!data || !response.ok)
        throw extractApiError(error, response.status, "Chưa tải được báo cáo.");
      return data;
    },
  });
  const auditQ = useQuery({
    queryKey: ["admin", "audit"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET(
        "/api/v1/admin/audit-logs",
        {
          params: { query: { limit: 15 } },
          signal,
        },
      );
      if (!data || !response.ok)
        throw extractApiError(
          error,
          response.status,
          "Chưa tải được nhật ký hệ thống.",
        );
      return data;
    },
  });

  if (summaryQ.isPending) return <Loading label="Đang tải tổng quan..." />;
  if (summaryQ.isError)
    return <ErrorState retry={() => void summaryQ.refetch()} />;
  const s = summaryQ.data;
  const kpis = [
    ["Sản phẩm đang bán", `${s.active_products} / ${s.total_products}`],
    ["Biến thể SKU", `${s.total_variants}`],
    ["Tồn kho (Thực / Giữ)", `${s.total_on_hand} / ${s.total_reserved}`],
    ["Tổng đơn hàng", `${s.total_orders}`],
    ["Doanh thu đã thu", money(s.paid_revenue_vnd)],
    [
      "Đợt Voucher đang mở",
      `${s.active_voucher_releases} (${s.issued_vouchers} đã cấp)`,
    ],
    ["Nhân viên / Khách", `${s.staff_count} NV · ${s.customer_count} KH`],
    ["Yêu cầu xử lý đang mở", `${s.open_issues}`],
  ];

  return (
    <div className="backoffice-page-stack">
      <div>
        <h1>Tổng quan cửa hàng</h1>
      </div>
      <div className="backoffice-kpi-grid">
        {kpis.map(([label, val]) => (
          <div key={label} className="admin-card">
            <div style={{ fontSize: "0.8rem", color: "#6b7280" }}>{label}</div>
            <div
              style={{
                fontSize: "1.3rem",
                fontWeight: 800,
                color: "#111827",
                marginTop: "6px",
              }}
            >
              {val}
            </div>
          </div>
        ))}
      </div>

      <CardLayout className="admin-card">
        <h2 style={{ marginTop: 0 }}>Nhật ký hệ thống gần nhất</h2>
        {auditQ.isPending ? (
          <Loading label="Đang tải nhật ký..." />
        ) : auditQ.isError ? (
          <ErrorState retry={() => void auditQ.refetch()} />
        ) : !auditQ.data.length ? (
          <p style={{ color: "#6b7280" }}>Chưa có bản ghi nhật ký nào.</p>
        ) : (
          <table className="admin-operations-table">
            <thead>
              <tr>
                <th>Thời điểm</th>
                <th>Chủ thể / Vai trò</th>
                <th>Hành động</th>
                <th>Đối tượng</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {auditQ.data.map((row) => (
                <tr key={row.id}>
                  <td>
                    {new Date(row.created_at).toLocaleString("vi-VN")}
                  </td>
                  <td>
                    <code>{row.actor_type}</code> · {row.actor_role ?? "SYSTEM"}
                  </td>
                  <td>
                    <code>{row.action}</code>
                  </td>
                  <td>
                    {row.entity_type} · {row.entity_id.slice(0, 14)}
                  </td>
                  <td>
                    {row.reason ?? JSON.stringify(row.changes)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardLayout>
    </div>
  );
}
