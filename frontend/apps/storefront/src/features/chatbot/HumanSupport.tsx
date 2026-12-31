import { useLayoutEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AUTH_ME_QUERY_KEY, useAuth } from "../auth/AuthContext";
import { api, mutationHeaders } from "@veloaxis/api-client";
import { SupportThread, type Conversation } from "@veloaxis/ui/SupportThread";

const channel = "/api/v1/support/conversations";
export function HumanSupport({
  paused,
  hidden,
  visible,
  session,
  badge,
}: {
  paused: boolean;
  hidden: boolean;
  visible: boolean;
  session: string | null;
  badge: (n: number) => void;
}) {
  const client = useQueryClient();
  const owner = useAuth().user?.id;
  const [list, setList] = useState<Conversation[]>([]);
  const [selected, select] = useState("");
  const [tick, refresh] = useState(0);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const pending = useRef<AbortController | null>(null);
  useLayoutEffect(() => () => pending.current?.abort(), []);
  useLayoutEffect(() => {
    if (paused) return;
    const controller = new AbortController();
    let timer: number;
    async function poll() {
      try {
        const { data, response } = await api.GET(channel, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (!data) {
          if ([401, 403].includes(response.status)) {
            setList([]);
            badge(0);
            select("");
            if (owner) {
              await client.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
            }
          }
          throw Error();
        }
        setList(data);
        badge(data.reduce((n, c) => n + c.unread, 0));
        fail("");
      } catch {
        if (controller.signal.aborted) return;
        fail("Mất kết nối. Đang thử lại…");
      }
      if (!controller.signal.aborted) timer = window.setTimeout(poll, 4000);
    }
    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [tick, badge, client, owner, paused]);
  async function start() {
    if (paused || busy) return;
    wait(true);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const { data } = await api.POST(channel, {
        body: { chat_session_id: session },
        headers: mutationHeaders,
        signal: controller.signal,
      });
      if (!data) throw Error();
      select(data.id);
      setList((old) => [data, ...old]);
      refresh((t) => t + 1);
    } catch {
      fail("Chưa mở được cuộc tư vấn.");
    } finally {
      wait(false);
    }
  }
  const current = list.find((c) => c.id === selected);
  return (
    <div hidden={hidden} className="chat-human">
      {error && <p role="alert">{error}</p>}
      {current ? (
        <>
          <button onClick={() => select("")}>Danh sách tư vấn</button>
          <SupportThread
            key={current.id}
            paused={paused}
            visible={visible}
            conversation={current}
            channel={channel}
            refresh={() => refresh((t) => t + 1)}
          />
        </>
      ) : (
        <>
          <p>
            {session
              ? "Liên kết phiên AI hiện tại với yêu cầu tư vấn? Lịch sử AI sẽ không được gửi."
              : "Gửi yêu cầu gặp nhân viên?"}
          </p>
          <button disabled={busy} onClick={() => void start()}>
            Yêu cầu tư vấn
          </button>
          {list.map((c) => (
            <button key={c.id} onClick={() => select(c.id)}>
              {c.conversation_code} ·{" "}
              {c.status === "CLOSED"
                ? "Đã kết thúc"
                : (c.staff_name ?? "Đang chờ")}{" "}
              · {c.unread} chưa đọc
            </button>
          ))}
        </>
      )}
    </div>
  );
}
