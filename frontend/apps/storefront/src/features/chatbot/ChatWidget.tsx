import {
  useLayoutEffect,
  useState,
  useRef,
  useEffect,
  useSyncExternalStore,
} from "react";
import { Link, useLocation } from "react-router";
import { useQueryClient } from "@tanstack/react-query";
import { api, mutationHeaders } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { money } from "@veloaxis/domain/catalog";
import { AUTH_ME_QUERY_KEY, useAuth } from "../auth/AuthContext";
import type { UserMe } from "../auth/api";
import { HumanSupport } from "./HumanSupport";
import "./chat.css";

type Entry = { text: string; answer?: components["schemas"]["ChatResponse"] };
type Turn = components["schemas"]["ChatRequest"];
const suggestions = [
  "Xe từ 10–20 triệu",
  "Sản phẩm đang giảm giá",
  "Tư vấn xe đi làm",
];

export function ChatWidget() {
  const client = useQueryClient();
  // A background /me request keeps the last successful data. Keep its subtree
  // mounted for drafts, but never treat cached data alone as proof of ownership.
  const auth = useSyncExternalStore(client.getQueryCache().subscribe, () =>
    client.getQueryState<UserMe | null>(AUTH_ME_QUERY_KEY),
  );
  const [away, setAway] = useState(document.hidden);
  useLayoutEffect(() => {
    let resume: number;
    function visibilityChanged() {
      window.clearTimeout(resume);
      setAway(true);
      // React Query starts the focus refetch after resuming paused mutations.
      if (!document.hidden) resume = window.setTimeout(() => setAway(false), 0);
    }
    document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      document.removeEventListener("visibilitychange", visibilityChanged);
      window.clearTimeout(resume);
    };
  }, []);
  if (auth?.data === undefined) return null;
  const paused =
    away || auth.status !== "success" || auth.fetchStatus !== "idle";
  return (
    <OwnerChat
      key={auth.data?.id ?? "guest"}
      paused={paused}
      guest={!auth.data}
    />
  );
}

function OwnerChat({ paused, guest }: { paused: boolean; guest: boolean }) {
  const { pathname } = useLocation();
  const [open, toggle] = useState(false);
  const [human, switchMode] = useState(false);
  const [visited, visit] = useState(false);
  const [unread, badge] = useState(0);
  const [session, setSession] = useState<string | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const hidden =
    paused ||
    /^\/(login|register|forgot-password|reset-password|checkout)(\/|$)/.test(
      pathname,
    );
  useLayoutEffect(() => {
    if (hidden) return;
    const viewport = window.visualViewport;
    function position() {
      const node = panel.current;
      if (!node) return;
      node.style.setProperty(
        "--height",
        (viewport?.height ?? innerHeight) + "px",
      );
      node.style.setProperty(
        "--offset",
        window.innerHeight -
          (viewport?.height ?? innerHeight) -
          (viewport?.offsetTop ?? 0) +
          "px",
      );
      if (!trigger.current) return;
      const x = window.innerWidth - 38;
      let bottom = 14;
      const buttons = document.querySelectorAll<HTMLElement>(
        "main button,main a,main input,footer a",
      );
      for (const el of Array.from(buttons).reverse()) {
        const r = el.getBoundingClientRect();
        if (
          r.right > x - 26 &&
          r.left < x + 26 &&
          r.bottom > innerHeight - bottom - 52 &&
          r.top < innerHeight - bottom &&
          r.height < 100
        )
          bottom = innerHeight - r.top + 6;
      }
      node.style.bottom = Math.min(bottom, innerHeight - 100) + "px";
    }
    position();
    const observer = new ResizeObserver(position);
    observer.observe(document.body);
    window.addEventListener("scroll", position, { passive: true });
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
    };
  }, [pathname, open, hidden]);
  function collapse() {
    toggle(false);
    requestAnimationFrame(() =>
      trigger.current?.focus({ preventScroll: true }),
    );
  }
  useEffect(() => {
    if (!open || hidden) return;
    panel.current
      ?.querySelector<HTMLElement>(":not([hidden]) > form input")
      ?.focus({ preventScroll: true });
    function escape(e: KeyboardEvent) {
      if (
        e.key === "Escape" &&
        !e.defaultPrevented &&
        !document.querySelector("dialog[open],[aria-modal=true]")
      )
        collapse();
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [open, hidden, human]);
  return (
    <aside
      className="vx-chat"
      ref={panel}
      hidden={hidden}
      inert={paused}
      aria-label="Chat VeloAxis"
    >
      {!open && (
        <button
          className="chat-trigger"
          ref={trigger}
          aria-label={`Chat với VeloAxis${unread ? " · " + unread + " chưa đọc" : ""}`}
          onClick={() => toggle(true)}
        >
          💬{unread || ""}
        </button>
      )}
      <section
        hidden={!open}
        className="chat-window"
        aria-label="Trợ lý tư vấn VeloAxis"
      >
        <header>
          <strong>Trợ lý VeloAxis</strong>
          <button onClick={collapse} aria-label="Thu gọn chatbot">
            ×
          </button>
        </header>
        <nav>
          <button aria-pressed={!human} onClick={() => switchMode(false)}>
            Hỏi AI
          </button>
          <button
            aria-pressed={human}
            onClick={() => {
              visit(true);
              switchMode(true);
            }}
          >
            Gặp nhân viên {unread || ""}
          </button>
        </nav>
        <AI
          paused={paused}
          guest={guest}
          hidden={human}
          visible={open && !hidden && !human}
          session={session}
          setSession={setSession}
          collapse={() => toggle(false)}
        />
        {visited && (
          <HumanSupport
            paused={paused}
            hidden={!human}
            visible={open && !hidden && human}
            session={session}
            badge={badge}
          />
        )}
      </section>
    </aside>
  );
}

function AI({
  paused,
  guest,
  hidden,
  visible,
  session,
  setSession,
  collapse,
}: {
  paused: boolean;
  guest: boolean;
  hidden: boolean;
  visible: boolean;
  session: string | null;
  setSession: (id: string | null) => void;
  collapse: () => void;
}) {
  const { refreshUser } = useAuth();
  const client = useQueryClient();
  const [input, edit] = useState("");
  const [messages, change] = useState<Entry[]>([]);
  const [busy, wait] = useState(false);
  const [failed, retry] = useState<Turn | null>(null);
  const [error, alert] = useState("");
  const pending = useRef<AbortController | null>(null);
  const history = useRef<HTMLDivElement>(null);
  const end = useRef(true);
  const [more, notify] = useState(false);
  useLayoutEffect(() => () => pending.current?.abort(), []);
  useLayoutEffect(() => {
    if (!visible || !history.current) return;
    if (end.current) history.current.scrollTop = history.current.scrollHeight;
    else notify(true);
  }, [messages, visible, busy]);
  async function send(body: Turn) {
    if (paused || busy || !body.message) return;
    const controller = new AbortController();
    pending.current = controller;
    const options = { signal: controller.signal, headers: mutationHeaders };
    if (!failed) change((old) => [...old, { text: body.message }]);
    edit("");
    wait(true);
    alert("");
    retry(null);
    try {
      if (guest && !session) {
        const prepared = await api.POST("/api/v1/chat/guest", options);
        const auth = client.getQueryState<UserMe | null>(AUTH_ME_QUERY_KEY);
        if (
          !prepared.response.ok ||
          auth?.data !== null ||
          auth.status !== "success" ||
          auth.fetchStatus !== "idle" ||
          document.hidden
        )
          throw Error();
      }
      const { data, response } = await api.POST("/api/v1/chat", {
        ...options,
        body,
      });
      if (controller.signal.aborted) return;
      if ([401, 403].includes(response.status)) {
        await refreshUser();
        return;
      }
      if (!data) throw Error();
      setSession(data.session_id);
      change((old) => [...old, { text: data.reply, answer: data }]);
    } catch {
      if (!controller.signal.aborted) {
        retry(body);
        alert("Chưa tra cứu được. Vui lòng thử lại.");
      }
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  function ask(text: string) {
    void send({
      message: text.trim(),
      session_id: session,
      request_id: crypto.randomUUID(),
    });
  }
  async function reset() {
    if (paused) return;
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    wait(true);
    try {
      if (session) {
        const { response } = await api.DELETE(
          "/api/v1/chat/sessions/{session_id}",
          {
            signal: controller.signal,
            headers: mutationHeaders,
            params: { path: { session_id: session } },
          },
        );
        if (!response.ok && response.status !== 404) throw Error();
      }
      change([]);
      edit("");
      setSession(null);
      retry(null);
      notify(false);
      alert("");
      end.current = true;
    } catch {
      alert("Chưa lưu trữ được cuộc trò chuyện.");
    } finally {
      if (!controller.signal.aborted) wait(false);
    }
  }
  return (
    <div className="chat-ai" hidden={hidden}>
      <div
        role="log"
        ref={history}
        onScroll={(e) => {
          const el = e.currentTarget;
          end.current = el.scrollTop + el.clientHeight >= el.scrollHeight - 25;
          if (end.current) notify(false);
        }}
      >
        <p>Xin chào! Bạn cần tìm xe đạp, phụ kiện hay ưu đãi nào?</p>
        {messages.map(({ text, answer }, i) => (
          <div key={i}>
            <p className={answer ? "answer" : "question"}>{text}</p>
            {answer?.products?.map((card) => (
              <article key={card.variant_id ?? card.slug}>
                <Link
                  onClick={collapse}
                  to={
                    "/products/" +
                    encodeURIComponent(card.slug) +
                    (card.variant_id
                      ? "?variant_id=" + encodeURIComponent(card.variant_id)
                      : "")
                  }
                >
                  {card.image && (
                    <img
                      src={card.image}
                      alt=""
                      width="54"
                      height="54"
                      loading="lazy"
                    />
                  )}
                  <strong>{card.name}</strong>{" "}
                  {[card.color, card.size].filter(Boolean).join(" · ")}
                  <br />
                  {money(card.list_price)} ·{" "}
                  {card.in_stock == null
                    ? "Chưa rõ tồn"
                    : card.in_stock
                      ? "Còn hàng"
                      : "Hết hàng"}
                </Link>
                {card.voucher_label && <p>{card.voucher_label}</p>}
                {card.release_id && (
                  <>
                    <Link
                      onClick={collapse}
                      to={"/promotions?focus=" + card.release_id}
                    >
                      Nhận ưu đãi
                    </Link>{" "}
                    ·{" "}
                    <Link
                      onClick={collapse}
                      to={"/products?release_id=" + card.release_id}
                    >
                      Mẫu áp dụng
                    </Link>
                  </>
                )}
              </article>
            ))}
            {answer?.destination && (
              <Link onClick={collapse} to={answer.destination}>
                Xem chi tiết
              </Link>
            )}
          </div>
        ))}
        {busy && (
          <span role="status">
            Đang tra cứu dữ liệu<span className="dots">•••</span>
          </span>
        )}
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
      {error && (
        <div role="alert">
          {error}{" "}
          {failed && <button onClick={() => void send(failed)}>Thử lại</button>}
        </div>
      )}
      <div className="chat-options">
        <button onClick={() => void reset()}>Bắt đầu lại</button>
        {suggestions.map((s) => (
          <button key={s} disabled={busy || !!failed} onClick={() => ask(s)}>
            {s}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(input);
        }}
      >
        <input
          aria-label="Câu hỏi cho AI"
          placeholder="Hỏi về xe đạp, giá, khuyến mãi..."
          maxLength={1000}
          disabled={busy || !!failed}
          value={input}
          onChange={(e) => edit(e.target.value)}
        />
        <button disabled={!input.trim() || busy || !!failed}>Gửi</button>
      </form>
    </div>
  );
}
