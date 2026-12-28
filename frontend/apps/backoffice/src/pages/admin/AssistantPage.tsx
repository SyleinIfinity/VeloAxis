import { CardLayout } from "../../shared/components/CardLayout";
import { useState, type FormEvent } from "react";
import { api, extractApiError } from "@veloaxis/api-client";

export function AssistantPage() {
  const [input, setInput] = useState("");
  const [reply, setReply] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [busy, setBusy] = useState(false);

  async function ask(e: FormEvent) {
    e.preventDefault();
    if (!input.trim()) return;
    setBusy(true);
    setErrorMsg("");
    try {
      const { data, error, response } = await api.POST("/api/v1/admin/chat", {
        body: { message: input.trim(), request_id: `adm-${Date.now()}` },
      });
      if (!data || !response.ok) {
        setErrorMsg(
          extractApiError(error, response.status, "Không thể kết nối trợ lý AI.")
            .message,
        );
        return;
      }
      setReply(data.reply);
      setStats(data.stats ?? null);
      setInput("");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="backoffice-page-stack">
      <h1 style={{ margin: 0 }}>Trợ lý AI Quản trị (Admin Scope)</h1>
      <CardLayout className="admin-card">
        <form onSubmit={ask} style={{ display: "flex", gap: "8px" }}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Hỏi tổng quan doanh thu, tồn kho sắp hết, đơn hàng, voucher..."
            style={{
              flex: 1,
              padding: "10px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
            }}
          />
          <button type="submit" className="admin-button primary" disabled={busy}>
            {busy ? "Đang truy vấn..." : "Hỏi trợ lý"}
          </button>
        </form>
        {errorMsg && (
          <p role="alert" style={{ marginTop: "12px", color: "#b91c1c" }}>
            {errorMsg}
          </p>
        )}
        {reply && (
          <div
            style={{
              marginTop: "14px",
              padding: "12px",
              background: "#f9fafb",
              borderRadius: "8px",
            }}
          >
            <p style={{ margin: "0 0 8px", fontWeight: 600 }}>{reply}</p>
            {stats && (
              <pre style={{ margin: 0, fontSize: "0.82rem" }}>
                {JSON.stringify(stats, null, 2)}
              </pre>
            )}
          </div>
        )}
      </CardLayout>
    </div>
  );
}
