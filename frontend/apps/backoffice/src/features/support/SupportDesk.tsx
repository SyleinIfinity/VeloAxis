import { useRef, useState, useLayoutEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { api, ApiError, mutationHeaders } from "@veloaxis/api-client";
import { SupportThread, type Conversation } from "@veloaxis/ui/SupportThread";
import {
  fetchSupportQueue,
  lastSupportPage,
} from "@veloaxis/api-client/support";
import { SupportPager } from "@veloaxis/ui/SupportPager";
import { useInternalAuth } from "../auth/InternalAuthContext";
import "./support.css";

export function SupportDesk() {
  const { internalUser } = useInternalAuth();
  if (!internalUser) return null;
  return (
    <Desk
      key={internalUser.employee_code}
      owner={internalUser.employee_code}
      admin={internalUser.role === "ADMIN"}
    />
  );
}

function Desk({ owner, admin }: { owner: string; admin: boolean }) {
  const [status, filter] = useState<Conversation["status"] | "">("");
  const [page, setPage] = useState(1);
  const [selected, select] = useState("");
  const [error, fail] = useState("");
  const [busy, setBusy] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useLayoutEffect(() => () => pending.current?.abort(), []);
  const channel = admin
    ? "/api/v1/admin/support/conversations"
    : "/api/v1/staff/support/conversations";
  const list = useQuery({
    queryKey: ["support", owner, status, page, selected],
    gcTime: 0,
    retry: false,
    refetchInterval: 3500,
    queryFn: ({ signal }) =>
      fetchSupportQueue(
        channel,
        signal,
        page,
        10,
        selected,
        status || undefined,
      ),
  });
  const queue = list.data?.queue;
  const current = list.data?.current;
  const denied =
    list.error instanceof ApiError && [401, 403].includes(list.error.status);
  useLayoutEffect(() => {
    if (selected && (denied || (list.isSuccess && !current))) select("");
    if (queue && page > lastSupportPage(queue)) setPage(lastSupportPage(queue));
  }, [page, queue, selected, denied, list.isSuccess, current]);
  function changePage(next: number) {
    select("");
    setPage(next);
    fail("");
  }
  const agents = useQuery({
    queryKey: ["support-agents", owner],
    enabled: admin,
    gcTime: 0,
    queryFn: async ({ signal }) => {
      const { data } = await api.GET("/api/v1/admin/staff", {
        signal,
        params: { query: { status: "ACTIVE", page_size: 100 } },
      });
      if (!data) throw Error();
      return data.items;
    },
  });
  async function assign(c: Conversation, form?: FormData) {
    if (busy) return;
    setBusy(true);
    fail("");
    const controller = new AbortController();
    pending.current = controller;
    const options = {
      params: { path: { key: c.id } },
      headers: mutationHeaders,
      signal: controller.signal,
    };
    try {
      const { data } = form
        ? await api.PATCH(
            "/api/v1/admin/support/conversations/{key}/assignment",
            {
              ...options,
              body: {
                version: c.version,
                staff_id: String(form.get("staff")),
                reason: String(form.get("reason")),
              },
            },
          )
        : await api.POST("/api/v1/staff/support/conversations/{key}/accept", {
            ...options,
            body: { version: c.version },
          });
      if (controller.signal.aborted) return;
      if (!data) throw Error();
      if (status === "WAITING") {
        filter("ACTIVE");
        setPage(1);
      } else if (selected === data.id) {
        void list.refetch();
      }
      select(data.id);
    } catch {
      if (!controller.signal.aborted) {
        fail("Chưa thể nhận hoặc chuyển tư vấn. Kiểm tra lại danh sách.");
        void list.refetch();
      }
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return (
    <section className={admin ? "admin-support" : "staff-support"}>
      <h2>{admin ? "Điều phối tư vấn" : "Tư vấn trực tiếp"}</h2>
      <select
        aria-label="Lọc tư vấn"
        value={status}
        disabled={busy}
        onChange={(e) => {
          filter(e.target.value as typeof status);
          changePage(1);
        }}
      >
        <option value="">Tất cả</option>
        <option value="WAITING">Hàng chờ</option>
        <option value="ACTIVE">Đang tư vấn</option>
        {admin && <option value="CLOSED">Đã kết thúc</option>}
      </select>
      {error && <p role="alert">{error}</p>}
      {list.isError && <p role="alert">Không thể tải tư vấn.</p>}
      {list.isPending && <p>Đang tải…</p>}
      {queue && !denied && (
        <>
          <p className="support-count">
            {queue.total === 0
              ? "Chưa có cuộc tư vấn."
              : `${queue.total} cuộc tư vấn · ${queue.unread_total} tin chưa đọc`}
          </p>
          <div className="support-list">
            {queue.items.map((c) => (
              <div key={c.id}>
                <button
                  disabled={busy}
                  aria-pressed={c.id === selected}
                  onClick={() =>
                    !admin && c.status === "WAITING"
                      ? void assign(c)
                      : select(c.id)
                  }
                >
                  {c.conversation_code} ·{" "}
                  {c.status === "CLOSED"
                    ? "Đã đóng"
                    : (c.staff_name ??
                      (admin ? "Đang chờ" : "Nhận tư vấn"))}{" "}
                  · {c.unread} chưa đọc
                </button>
              </div>
            ))}
          </div>
          <SupportPager queue={queue} onChange={changePage} disabled={busy} />
          {current && (
            <>
              {admin && current.status !== "CLOSED" && (
                <form
                  key={current.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void assign(current, new FormData(e.currentTarget));
                  }}
                >
                  <select name="staff" aria-label="Nhân viên" required>
                    <option value="">Chọn nhân viên</option>
                    {agents.data?.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.full_name} · {a.employee_code}
                      </option>
                    ))}
                  </select>
                  <input
                    name="reason"
                    placeholder="Lý do phân công"
                    minLength={2}
                    maxLength={255}
                    required
                  />
                  <button disabled={busy}>Phân công</button>
                </form>
              )}
              <SupportThread
                key={current.id}
                channel={channel}
                conversation={current}
                refresh={() => void list.refetch()}
              />
            </>
          )}
        </>
      )}
    </section>
  );
}
