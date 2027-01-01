import { useState, useLayoutEffect, useRef, type FormEvent } from "react";
import { api, mutationHeaders } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { useInternalAuth } from "../../features/auth/InternalAuthContext";
import { CardLayout } from "../../shared/components/CardLayout";

export function AssistantPage() {
  const { internalUser } = useInternalAuth();
  return internalUser?.role === "ADMIN" ? (
    <Assistant key={internalUser.employee_code} />
  ) : null;
}

function Assistant() {
  const [answers, setAnswers] = useState<
    components["schemas"]["ChatResponse"][]
  >([]);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const retry = useRef<components["schemas"]["AdminChatRequest"] | null>(null);
  const session = answers[0]?.session_id;
  useLayoutEffect(() => () => pending.current?.abort(), []);
  async function ask(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    const from = String(fields.get("from") || "") || null;
    const to = String(fields.get("to") || "") || null;
    if (!!from !== !!to || (from && to && from >= to)) {
      fail("Kiểm tra ngày bắt đầu và kết thúc.");
      return;
    }
    const body: components["schemas"]["AdminChatRequest"] = {
      session_id: session,
      message: String(fields.get("message")).trim(),
      report: {
        from,
        to,
        group_by: "month",
        threshold: 3,
        top_n: 10,
        payment_mode: fields.get("mode") === "LIVE" ? "LIVE" : "TEST",
      },
    };
    if (!body.message) return;
    const previous = retry.current;
    body.request_id =
      previous?.message === body.message &&
      JSON.stringify(previous.report) === JSON.stringify(body.report)
        ? previous.request_id
        : crypto.randomUUID();
    retry.current = body;
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    fail("");
    try {
      const { data, response } = await api.POST("/api/v1/admin/chat", {
        signal: controller.signal,
        headers: mutationHeaders,
        body,
      });
      if (controller.signal.aborted) return;
      if (response.status === 401 || response.status === 403) setAnswers([]);
      if (!data) throw Error();
      setAnswers((old) => [data, ...old]);
      retry.current = null;
    } catch {
      fail("Không thể tra cứu báo cáo. Kiểm tra quyền hoặc thử lại.");
    } finally {
      wait(false);
    }
  }
  async function archive() {
    if (!session) return;
    wait(true);
    try {
      const { response } = await api.DELETE(
        "/api/v1/admin/chat/sessions/{session_id}",
        { headers: mutationHeaders, params: { path: { session_id: session } } },
      );
      if (!response.ok) throw Error();
      setAnswers([]);
      retry.current = null;
      fail("");
    } catch {
      fail("Không thể lưu trữ.");
    } finally {
      wait(false);
    }
  }
  return (
    <div className="backoffice-page-stack">
      <h1>Trợ lý AI Quản trị</h1>
      <CardLayout className="admin-card">
        <form onSubmit={ask} className="admin-form-grid">
          <label>
            Từ ngày
            <input type="date" name="from" />
          </label>
          <label>
            Đến trước ngày
            <input type="date" name="to" />
          </label>
          <label>
            Thanh toán
            <select name="mode">
              <option>TEST</option>
              <option>LIVE</option>
            </select>
          </label>
          <label>
            Câu hỏi
            <input
              name="message"
              required
              maxLength={1000}
              placeholder="Tổng quan doanh thu, tồn kho…"
            />
          </label>
          <button className="admin-button primary" disabled={busy}>
            Hỏi trợ lý
          </button>
          {session && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void archive()}
            >
              Lưu trữ
            </button>
          )}
        </form>
        {error && <p role="alert">{error}</p>}
        {answers.map(({ reply, stats, queried_at, sources }, i) => {
          const filters = stats?.filters as Record<string, string> | undefined;
          return (
            <article key={i}>
              <h2>{reply}</h2>
              {stats && (
                <>
                  <p>
                    {sources?.join(", ")} · {filters?.payment_mode} ·{" "}
                    {filters?.from
                      ? filters.from + " đến trước " + filters.to
                      : "Toàn kỳ"}{" "}
                    · {String(stats.timezone)} ·{" "}
                    {new Date(queried_at).toLocaleString("vi-VN", {
                      timeZone: "Asia/Ho_Chi_Minh",
                    })}
                  </p>
                  <ul>
                    {Object.entries(stats.orders_by_status ?? {}).map(
                      ([status, count]) => (
                        <li key={status}>
                          {status} · {String(count)} đơn
                        </li>
                      ),
                    )}
                  </ul>
                  <ul>
                    {Array.isArray(stats.low_stock_items) &&
                      stats.low_stock_items.map((item) => (
                        <li key={item.sku}>
                          {item.sku} · {item.available} còn bán
                        </li>
                      ))}
                  </ul>
                </>
              )}
            </article>
          );
        })}
      </CardLayout>
    </div>
  );
}
