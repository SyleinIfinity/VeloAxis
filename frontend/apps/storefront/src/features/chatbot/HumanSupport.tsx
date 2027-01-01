import { useLayoutEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AUTH_ME_QUERY_KEY } from "../auth/AuthContext";
import { api, ApiError, mutationHeaders } from "@veloaxis/api-client";
import {
  fetchSupportQueue,
  lastSupportPage,
} from "@veloaxis/api-client/support";
import { SupportPager } from "@veloaxis/ui/SupportPager";
import { SupportThread } from "@veloaxis/ui/SupportThread";

const channel = "/api/v1/support/conversations";
export function HumanSupport({
  owner,
  paused,
  hidden,
  visible,
  session,
  badge,
}: {
  owner?: string;
  paused: boolean;
  hidden: boolean;
  visible: boolean;
  session: string | null;
  badge: (n: number) => void;
}) {
  const client = useQueryClient();
  // Preserve the query key across a failed /me refresh. The parent gates access
  // until verification succeeds and remounts this subtree when the owner changes.
  const [page, setPage] = useState(1);
  const [selected, select] = useState("");
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const rechecked = useRef(false);
  useLayoutEffect(() => () => pending.current?.abort(), []);

  const list = useQuery({
    queryKey: ["support", owner, page, selected],
    enabled: !paused,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: 4000,
    queryFn: ({ signal }) =>
      fetchSupportQueue(channel, signal, page, 5, selected),
  });
  const queue = list.data?.queue;
  const denied =
    list.error instanceof ApiError && [401, 403].includes(list.error.status);
  const current = denied ? undefined : list.data?.current;
  useLayoutEffect(() => {
    if (paused) {
      void client.cancelQueries({ queryKey: ["support", owner] });
      return;
    }
    if (denied) {
      select("");
      badge(0);
      // A persistent 403 can occur even for a valid /me. Do not let the two
      // queries continuously restart one another until the queue recovers.
      if (owner && !rechecked.current) {
        rechecked.current = true;
        void client.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
      }
      return;
    }
    if (!queue || !list.isSuccess) return;
    rechecked.current = false;
    if (selected && !current) select("");
    badge(queue.unread_total);
    if (page > lastSupportPage(queue)) setPage(lastSupportPage(queue));
  }, [
    paused,
    denied,
    badge,
    owner,
    client,
    page,
    queue,
    list.isSuccess,
    selected,
    current,
  ]);

  async function start() {
    if (paused || busy || document.hidden) return;
    wait(true);
    fail("");
    const controller = new AbortController();
    pending.current = controller;
    try {
      const { data } = await api.POST(channel, {
        body: { chat_session_id: session },
        headers: mutationHeaders,
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      if (!data) throw Error();
      setPage(1);
      select(data.id);
    } catch {
      if (!controller.signal.aborted) fail("Chưa mở được cuộc tư vấn.");
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  return (
    <div hidden={hidden} className="chat-human">
      {error && <p role="alert">{error}</p>}
      {list.isError && (
        <p role="alert">
          {denied
            ? "Chưa xác nhận được quyền xem tư vấn. Đang thử lại…"
            : "Mất kết nối. Đang thử lại…"}
        </p>
      )}
      {current ? (
        <>
          <button onClick={() => select("")}>Danh sách tư vấn</button>
          <SupportThread
            key={current.id}
            paused={paused}
            visible={visible}
            conversation={current}
            channel={channel}
            refresh={() =>
              void client.invalidateQueries({ queryKey: ["support", owner] })
            }
          />
        </>
      ) : list.isPending ? (
        <p role="status">Đang tải tư vấn…</p>
      ) : (
        !denied && (
          <>
            <p>
              {session
                ? "Liên kết phiên AI hiện tại với yêu cầu tư vấn? Lịch sử AI sẽ không được gửi."
                : "Gửi yêu cầu gặp nhân viên?"}
            </p>
            <button disabled={busy} onClick={() => void start()}>
              Yêu cầu tư vấn
            </button>
            {queue && queue.total > 0 && (
              <strong>Lịch sử tư vấn ({queue.total})</strong>
            )}
            {queue?.items.map((c) => (
              <button key={c.id} disabled={busy} onClick={() => select(c.id)}>
                {c.conversation_code} ·{" "}
                {c.status === "CLOSED"
                  ? "Đã kết thúc"
                  : (c.staff_name ?? "Đang chờ")}{" "}
                · {c.unread} chưa đọc
              </button>
            ))}
            {queue && (
              <SupportPager queue={queue} onChange={setPage} disabled={busy} />
            )}
          </>
        )
      )}
    </div>
  );
}
