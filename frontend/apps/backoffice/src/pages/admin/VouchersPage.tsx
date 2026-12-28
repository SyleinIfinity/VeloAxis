import { CardLayout } from "../../shared/components/CardLayout";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, extractApiError, mutationHeaders } from "@veloaxis/api-client";
import { ErrorState, Loading } from "@veloaxis/ui/States";
import { money } from "@veloaxis/utils";

export function VouchersPage() {
  const qc = useQueryClient();
  const [progName, setProgName] = useState("");
  const [dtype, setDtype] = useState<"FIXED" | "PERCENT">("FIXED");
  const [dval, setDval] = useState("200000");
  const [maxCap, setMaxCap] = useState("500000");
  const [minSpend, setMinSpend] = useState("1000000");
  const [msg, setMsg] = useState("");

  const progsQ = useQuery({
    queryKey: ["admin", "voucher-programs"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET(
        "/api/v1/admin/voucher-programs",
        { signal },
      );
      if (!data || !response.ok)
        throw extractApiError(
          error,
          response.status,
          "Chưa tải được chương trình voucher.",
        );
      return data.items;
    },
  });
  const relsQ = useQuery({
    queryKey: ["admin", "voucher-releases"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET(
        "/api/v1/admin/voucher-releases",
        { signal },
      );
      if (!data || !response.ok)
        throw extractApiError(
          error,
          response.status,
          "Chưa tải được đợt phát hành.",
        );
      return data.items;
    },
  });

  async function createProgram(e: FormEvent) {
    e.preventDefault();
    setMsg("");
    const { data, error, response } = await api.POST(
      "/api/v1/admin/voucher-programs",
      {
        headers: mutationHeaders,
        body: {
          name: progName,
          description: "",
          discount_type: dtype,
          discount_value: Number(dval),
          max_discount_amount: dtype === "PERCENT" ? Number(maxCap) : null,
          min_spend_amount: Number(minSpend),
          scope_type: "ALL",
          scope_ids: [],
        },
      },
    );
    if (!data || !response.ok) {
      setMsg(
        extractApiError(error, response.status, "Lỗi tạo chương trình").message,
      );
      return;
    }
    setProgName("");
    setMsg(`Đã tạo chương trình ${data.program_code} — ${data.name}`);
    void qc.invalidateQueries({ queryKey: ["admin", "voucher-programs"] });
  }

  async function quickPublishRelease(programId: string, programName: string) {
    setMsg("");
    const now = new Date();
    const ends = new Date(now.getTime() + 14 * 86400 * 1000);
    const created = await api.POST(
      "/api/v1/admin/voucher-programs/{program_id}/releases",
      {
        params: { path: { program_id: programId } },
        headers: mutationHeaders,
        body: {
          title: `Đợt mở bán: ${programName}`,
          channel: "PUBLIC",
          starts_at: new Date(now.getTime() - 60_000).toISOString(),
          ends_at: ends.toISOString(),
          quota: 50,
        },
      },
    );
    if (!created.data || !created.response.ok) {
      setMsg(
        extractApiError(created.error, created.response.status, "Lỗi tạo đợt")
          .message,
      );
      return;
    }
    const pub = await api.POST(
      "/api/v1/admin/voucher-releases/{release_id}/publish",
      {
        params: {
          path: { release_id: created.data.id },
          header: { "idempotency-key": `admin-quick-pub-${created.data.id}` },
        },
        headers: mutationHeaders,
        body: { version: created.data.version, customer_ids: [] },
      },
    );
    if (!pub.response.ok) {
      setMsg(
        extractApiError(pub.error, pub.response.status, "Lỗi phát hành")
          .message,
      );
      return;
    }
    setMsg(`Đã phát hành công khai đợt ${created.data.release_code}!`);
    void qc.invalidateQueries({ queryKey: ["admin", "voucher-releases"] });
  }

  return (
    <div className="backoffice-page-stack">
      <h1 style={{ margin: 0 }}>
        Quản trị Chương trình (KM-) &amp; Đợt Voucher (PH-)
      </h1>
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
        <h2 style={{ marginTop: 0 }}>Tạo chương trình khuyến mãi mới</h2>
        <form
          onSubmit={createProgram}
          style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}
        >
          <input
            required
            placeholder="Tên chương trình"
            value={progName}
            onChange={(e) => setProgName(e.target.value)}
            style={{
              flex: "1 1 200px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #d1d5db",
            }}
          />
          <select
            value={dtype}
            onChange={(e) => setDtype(e.target.value as "FIXED" | "PERCENT")}
            style={{
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #d1d5db",
            }}
          >
            <option value="FIXED">FIXED (VND)</option>
            <option value="PERCENT">PERCENT (%)</option>
          </select>
          <input
            type="number"
            placeholder="Giá trị giảm"
            value={dval}
            onChange={(e) => setDval(e.target.value)}
            style={{
              width: "120px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #d1d5db",
            }}
          />
          {dtype === "PERCENT" && (
            <input
              type="number"
              placeholder="Trần giảm tối đa"
              value={maxCap}
              onChange={(e) => setMaxCap(e.target.value)}
              style={{
                width: "130px",
                padding: "8px",
                borderRadius: "6px",
                border: "1px solid #d1d5db",
              }}
            />
          )}
          <input
            type="number"
            placeholder="Đơn tối thiểu"
            value={minSpend}
            onChange={(e) => setMinSpend(e.target.value)}
            style={{
              width: "130px",
              padding: "8px",
              borderRadius: "6px",
              border: "1px solid #d1d5db",
            }}
          />
          <button type="submit" className="admin-button primary">
            + Tạo chương trình
          </button>
        </form>
      </CardLayout>

      <CardLayout className="admin-card">
        <h2 style={{ marginTop: 0 }}>
          Chương trình ({progsQ.data?.length ?? 0})
        </h2>
        {progsQ.isPending ? (
          <Loading label="Đang tải chương trình..." />
        ) : progsQ.isError ? (
          <ErrorState retry={() => void progsQ.refetch()} />
        ) : (
          <table className="admin-operations-table">
            <thead>
              <tr>
                <th>Mã KM</th>
                <th>Tên</th>
                <th>Quy tắc</th>
                <th>Phạm vi</th>
                <th>Phát hành nhanh</th>
              </tr>
            </thead>
            <tbody>
              {progsQ.data.map((p) => (
                <tr key={p.id}>
                  <td>
                    <code>{p.program_code}</code>
                  </td>
                  <td>{p.name}</td>
                  <td>
                    {p.discount_type === "PERCENT"
                      ? `-${p.discount_value}% (trần ${money(p.max_discount_amount ?? 0)})`
                      : `-${money(p.discount_value)}`}{" "}
                    · Đơn ≥ {money(p.min_spend_amount)}
                  </td>
                  <td>{p.scope_type}</td>
                  <td>
                    <button
                      type="button"
                      className="admin-button primary"
                      onClick={() => void quickPublishRelease(p.id, p.name)}
                    >
                      + Phát hành đợt PUBLIC
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardLayout>

      <CardLayout className="admin-card">
        <h2 style={{ marginTop: 0 }}>
          Các đợt phát hành ({relsQ.data?.length ?? 0})
        </h2>
        {relsQ.isPending ? (
          <Loading label="Đang tải đợt phát hành..." />
        ) : relsQ.isError ? (
          <ErrorState retry={() => void relsQ.refetch()} />
        ) : (
          <table className="admin-operations-table">
            <thead>
              <tr>
                <th>Mã đợt</th>
                <th>Tiêu đề</th>
                <th>Kênh</th>
                <th>Cấp / Giữ / Dùng</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {relsQ.data.map((r) => (
                <tr key={r.id}>
                  <td>
                    <code>{r.release_code}</code>
                    {r.promo_code && (
                      <div>
                        <small>{r.promo_code}</small>
                      </div>
                    )}
                  </td>
                  <td>{r.title}</td>
                  <td>
                    <code>{r.channel}</code>
                  </td>
                  <td>
                    {r.issued_count}/{r.quota} · Giữ: {r.held_count} · Dùng:{" "}
                    {r.used_count}
                  </td>
                  <td>
                    <code>{r.status}</code>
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
