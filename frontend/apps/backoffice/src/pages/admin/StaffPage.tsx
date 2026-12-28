import { CardLayout } from "../../shared/components/CardLayout";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, extractApiError, mutationHeaders } from "@veloaxis/api-client";
import { ErrorState, Loading } from "@veloaxis/ui/States";

export function StaffPage() {
  const qc = useQueryClient();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");

  const staffQ = useQuery({
    queryKey: ["admin", "staff-all"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/v1/admin/staff", {
        signal,
      });
      if (!data || !response.ok)
        throw extractApiError(error, response.status, "Chưa tải được nhân viên.");
      return data.items;
    },
  });
  const issuesQ = useQuery({
    queryKey: ["admin", "issues"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/api/v1/admin/issues", {
        signal,
      });
      if (!data || !response.ok)
        throw extractApiError(
          error,
          response.status,
          "Chưa tải được yêu cầu xử lý.",
        );
      return data;
    },
  });

  async function inviteStaff(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const { data, error, response } = await api.POST("/api/v1/admin/staff", {
      headers: mutationHeaders,
      body: { full_name: fullName, username, email },
    });
    if (!data || !response.ok) {
      setMsg(
        extractApiError(error, response.status, "Lỗi mời nhân viên").message,
      );
      return;
    }
    setFullName("");
    setUsername("");
    setEmail("");
    setMsg(
      `Đã tạo nhân viên ${data.employee_code} (INVITED · G02 độc lập với khách hàng A01).` +
        (data.activation_token_preview
          ? ` Link kích hoạt dev: /staff/activate?token=${data.activation_token_preview}`
          : ""),
    );
    void qc.invalidateQueries({ queryKey: ["admin", "staff-all"] });
  }

  const updateStaffMut = useMutation({
    mutationFn: async (vars: {
      id: string;
      status: "ACTIVE" | "SUSPENDED" | "REVOKED";
      version: number;
    }) => {
      const { response, error } = await api.PATCH(
        "/api/v1/admin/staff/{staff_id}",
        {
          params: { path: { staff_id: vars.id } },
          headers: mutationHeaders,
          body: {
            status: vars.status,
            version: vars.version,
            reason: `Admin chuyển trạng thái sang ${vars.status}`,
          },
        },
      );
      if (!response.ok)
        throw extractApiError(error, response.status, "Lỗi cập nhật nhân sự");
    },
    onSuccess: () => {
      setMsg("Đã cập nhật trạng thái nhân sự.");
      void qc.invalidateQueries({ queryKey: ["admin", "staff-all"] });
    },
  });

  return (
    <div className="backoffice-page-stack">
      <h1 style={{ margin: 0 }}>
        Quản lý Nhân viên (NV-) &amp; Yêu cầu xử lý (YC-)
      </h1>
      {msg && (
        <p
          style={{
            padding: "10px",
            background: "#eff6ff",
            borderRadius: "8px",
            margin: 0,
            wordBreak: "break-all",
          }}
        >
          {msg}
        </p>
      )}
      <CardLayout className="admin-card">
        <h2 style={{ marginTop: 0 }}>Mời nhân viên mới qua Gmail (BP-15)</h2>
        <form
          onSubmit={inviteStaff}
          style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
        >
          <input
            required
            placeholder="Họ và tên nhân viên"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            style={{
              flex: "1 1 180px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #d1d5db",
            }}
          />
          <input
            required
            placeholder="Tên đăng nhập"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            style={{
              width: "160px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #d1d5db",
            }}
          />
          <input
            required
            type="email"
            placeholder="Email công việc"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{
              flex: "1 1 200px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #d1d5db",
            }}
          />
          <button type="submit" className="admin-button primary">
            + Gửi lời mời
          </button>
        </form>
      </CardLayout>

      <CardLayout className="admin-card">
        <h2 style={{ marginTop: 0 }}>
          Danh sách Staff ({staffQ.data?.length ?? 0})
        </h2>
        {staffQ.isPending ? (
          <Loading label="Đang tải danh sách nhân viên..." />
        ) : staffQ.isError ? (
          <ErrorState retry={() => void staffQ.refetch()} />
        ) : (
          <table className="admin-operations-table">
            <thead>
              <tr>
                <th>Mã NV</th>
                <th>Họ tên / Username</th>
                <th>Email</th>
                <th>Trạng thái</th>
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {staffQ.data.map((st) => (
                <tr key={st.id}>
                  <td>
                    <code>{st.employee_code}</code>
                  </td>
                  <td>
                    {st.full_name} ({st.username})
                  </td>
                  <td>{st.email}</td>
                  <td>
                    <code>{st.status}</code>
                  </td>
                  <td className="admin-cell-actions">
                    {st.status === "ACTIVE" && (
                      <button
                        type="button"
                        className="admin-button"
                        onClick={() =>
                          updateStaffMut.mutate({
                            id: st.id,
                            status: "SUSPENDED",
                            version: st.version,
                          })
                        }
                      >
                        Tạm khóa
                      </button>
                    )}
                    {st.status === "SUSPENDED" && (
                      <button
                        type="button"
                        className="admin-button primary"
                        onClick={() =>
                          updateStaffMut.mutate({
                            id: st.id,
                            status: "ACTIVE",
                            version: st.version,
                          })
                        }
                      >
                        Mở khóa
                      </button>
                    )}
                    {st.status !== "REVOKED" && (
                      <button
                        type="button"
                        className="admin-button"
                        onClick={() =>
                          updateStaffMut.mutate({
                            id: st.id,
                            status: "REVOKED",
                            version: st.version,
                          })
                        }
                      >
                        Thu hồi
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardLayout>

      <CardLayout className="admin-card">
        <h2 style={{ marginTop: 0 }}>
          Yêu cầu xử lý từ Staff ({issuesQ.data?.length ?? 0})
        </h2>
        {issuesQ.isPending ? (
          <Loading label="Đang tải yêu cầu xử lý..." />
        ) : issuesQ.isError ? (
          <ErrorState retry={() => void issuesQ.refetch()} />
        ) : !issuesQ.data.length ? (
          <p style={{ color: "#6b7280" }}>Chưa có yêu cầu xử lý nào.</p>
        ) : (
          <table className="admin-operations-table">
            <thead>
              <tr>
                <th>Mã YC</th>
                <th>Đối tượng</th>
                <th>Lý do</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {issuesQ.data.map((it) => (
                <tr key={it.id}>
                  <td>
                    <code>{it.issue_code}</code>
                  </td>
                  <td>
                    {it.order_id
                      ? `Đơn ${it.order_id.slice(0, 8)}`
                      : `SKU ${it.variant_id}`}
                  </td>
                  <td>{it.reason}</td>
                  <td>
                    <code>{it.status}</code>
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
