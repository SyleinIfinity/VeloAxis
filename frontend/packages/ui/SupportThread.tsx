import { useLayoutEffect, useRef, useState } from "react";
import type { components } from "@veloaxis/api-client/schema";
import { api, mutationHeaders } from "@veloaxis/api-client";

export type Conversation = components["schemas"]["Conversation"];
type Message = components["schemas"]["Message"];
type Send = components["schemas"]["Send"];
type Channel =
  | "/api/v1/support/conversations"
  | "/api/v1/staff/support/conversations"
  | "/api/v1/admin/support/conversations";

export function SupportThread({
  channel,
  conversation,
  refresh,
  visible = true,
  paused = false,
}: {
  channel: Channel;
  conversation: Conversation;
  refresh: () => void;
  visible?: boolean;
  paused?: boolean;
}) {
  const monitor = channel === "/api/v1/admin/support/conversations";
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const [offline, setOffline] = useState(false);
  const [denied, setDenied] = useState(false);
  const [tick, reload] = useState(0);
  const cursor = useRef(0);
  const readThrough = useRef(0);
  const key = conversation.id;
  const retry = useRef<Send | null>(null);
  const pending = useRef<AbortController | null>(null);
  const history = useRef<HTMLDivElement>(null);
  const end = useRef(true);
  const [more, setMore] = useState(false);
  useLayoutEffect(() => () => pending.current?.abort(), []);
  useLayoutEffect(() => {
    if (paused) return;
    const controller = new AbortController();
    const signal = controller.signal;
    let timer: number;
    async function poll() {
      try {
        const { data, response } = await api.GET(`${channel}/{key}/messages`, {
          signal,
          params: { path: { key }, query: { after: cursor.current } },
        });
        if (signal.aborted) return;
        if ([401, 403, 404].includes(response.status)) {
          setDenied(true);
          setMessages([]);
          return;
        }
        if (!data) throw Error();
        // Reconnection can replay the last page. Never move the cursor backwards.
        const incoming = data.filter((message) => message.id > cursor.current);
        if (incoming.length) {
          cursor.current = incoming[incoming.length - 1].id;
          setMessages((old) => [...old, ...incoming]);
          if (!end.current) setMore(true);
        }
        if (
          visible &&
          document.visibilityState === "visible" &&
          channel !== "/api/v1/admin/support/conversations" &&
          cursor.current > readThrough.current
        ) {
          const through = cursor.current;
          const res = await api.PATCH(`${channel}/{key}/read`, {
            signal,
            headers: mutationHeaders,
            params: { path: { key } },
            body: { through },
          });
          if (signal.aborted) return;
          if (!res.response.ok) throw Error();
          readThrough.current = through;
        }
        setOffline(false);
        if (data.length === 50 && incoming.length) {
          timer = window.setTimeout(poll, 0);
          return;
        }
        if (conversation.status === "CLOSED") return;
      } catch {
        if (signal.aborted) return;
        setOffline(true);
      }
      timer = window.setTimeout(poll, 2500);
    }
    void poll();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [channel, key, tick, visible, conversation.status, paused]);
  useLayoutEffect(() => {
    if (end.current && history.current)
      history.current.scrollTop = history.current.scrollHeight;
  }, [messages, visible]);

  async function mutate(close = false) {
    if (paused || busy || channel === "/api/v1/admin/support/conversations")
      return;
    const content = text.trim();
    if (!close && !content) return;
    setBusy(true);
    setFailure("");
    const controller = new AbortController();
    pending.current = controller;
    const options = {
      signal: controller.signal,
      headers: mutationHeaders,
      params: { path: { key } },
    };
    try {
      if (!close && retry.current?.content !== content)
        retry.current = { content, idempotency_key: crypto.randomUUID() };
      const res = close
        ? await api.POST(`${channel}/{key}/close`, {
            ...options,
            body: { version: conversation.version },
          })
        : await api.POST(`${channel}/{key}/messages`, {
            ...options,
            body: retry.current!,
          });
      if (controller.signal.aborted) return;
      if (!res.response.ok) throw Error();
      retry.current = null;
      setText("");
      reload((t) => t + 1);
      refresh();
    } catch {
      if (!controller.signal.aborted)
        setFailure("Chưa thực hiện được. Hãy kiểm tra kết nối và thử lại.");
    } finally {
      setBusy(false);
    }
  }
  if (denied)
    return <p role="alert">Bạn không còn quyền truy cập cuộc tư vấn này.</p>;
  return (
    <section className="support-thread" aria-label="Cuộc tư vấn">
      <strong>
        {conversation.conversation_code} ·{" "}
        {conversation.status === "CLOSED"
          ? "Đã kết thúc"
          : (conversation.staff_name ?? "Đang chờ nhân viên")}
      </strong>
      {offline && <p role="status">Mất kết nối, đang thử lại…</p>}
      <div
        ref={history}
        role="log"
        onScroll={(e) => {
          const el = e.currentTarget;
          end.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
          if (end.current) setMore(false);
        }}
      >
        {messages.map((m) => (
          <p key={m.id}>
            <b>{m.sender_type === "STAFF" ? "Nhân viên" : "Khách"}</b> ·{" "}
            {m.content}
          </p>
        ))}
      </div>
      {more && (
        <button
          onClick={() =>
            history.current?.scrollTo(0, history.current.scrollHeight)
          }
        >
          Tin mới
        </button>
      )}
      {failure && <p role="alert">{failure}</p>}
      {!monitor && conversation.status !== "CLOSED" && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void mutate();
            }}
          >
            <input
              aria-label="Tin nhắn tư vấn"
              maxLength={2000}
              disabled={busy}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <button disabled={busy || !text.trim()}>Gửi</button>
          </form>
          <button disabled={busy} onClick={() => void mutate(true)}>
            Kết thúc tư vấn
          </button>
        </>
      )}
    </section>
  );
}
