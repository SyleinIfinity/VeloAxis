import { useAuth, AUTH_ME_QUERY_KEY } from "../auth/AuthContext";
import { useQueryClient } from "@tanstack/react-query";
import { api, mutationHeaders } from "@veloaxis/api-client";
import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router";
import { money } from "@veloaxis/domain/catalog";

interface ChatCard {
  product_code: string;
  slug: string;
  name: string;
  list_price: number;
  in_stock: boolean | null;
  image?: string | null;
  voucher_label?: string | null;
}

interface ChatEntry {
  role: "USER" | "ASSISTANT";
  text: string;
  products?: ChatCard[];
}

const SUGGESTIONS = [
  "Xe từ 10–20 triệu",
  "Sản phẩm đang giảm giá",
  "Tư vấn xe đi làm",
];

export function ChatWidget() {
  const { user, isLoading } = useAuth();
  const auth = useQueryClient().getQueryState(AUTH_ME_QUERY_KEY);
  if (isLoading || auth?.status !== "success") return null;
  return <OwnerChat key={user?.id ?? "guest"} />;
}

function OwnerChat() {
  const [generation, restart] = useState(0);
  return <Conversation key={generation} initiallyOpen={generation > 0}
    restart={() => restart((value) => value + 1)} />;
}

function Conversation({ initiallyOpen, restart }: { initiallyOpen: boolean; restart: () => void }) {
  const pending = useRef<AbortController | null>(null);
  useLayoutEffect(() => () => pending.current?.abort(), []);
  const [open, setOpen] = useState(initiallyOpen);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      role: "ASSISTANT",
      text: "Xin chào! Tôi là trợ lý VeloAxis. Bạn cần tìm xe đạp, phụ kiện hay ưu đãi voucher nào?",
    },
  ]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    setMessages((prev) => [...prev, { role: "USER", text: trimmed }]);
    setInput("");
    setBusy(true);
    const controller = new AbortController();
    pending.current = controller;
    try {
      const { data } = await api.POST("/api/v1/chat", {
        signal: controller.signal,
        headers: mutationHeaders,
        body: { session_id: sessionId, message: trimmed, request_id: crypto.randomUUID() },
      });
      if (controller.signal.aborted) return;
      if (!data) throw new Error("API error");
      setSessionId(data.session_id);
      setMessages((prev) => [
        ...prev,
        { role: "ASSISTANT", text: data.reply, products: data.products ?? [] },
      ]);
    } catch {
      if (controller.signal.aborted) return;
      setMessages((prev) => [
        ...prev,
        {
          role: "ASSISTANT",
          text: "Chưa kết nối được trợ lý tư vấn. Vui lòng thử lại sau.",
        },
      ]);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div
      style={{
        position: "fixed",
        right: "20px",
        bottom: "20px",
        zIndex: 60,
        fontFamily: "inherit",
      }}
    >
      {open ? (
        <section
          aria-label="Trợ lý tư vấn VeloAxis"
          style={{
            width: "360px",
            maxWidth: "calc(100vw - 32px)",
            height: "500px",
            maxHeight: "calc(100vh - 100px)",
            background: "#fff",
            borderRadius: "16px",
            boxShadow: "0 20px 50px rgba(0,0,0,0.22)",
            border: "1px solid #e5e7eb",
            display: "flex",
            flexDirection: "column",
            overflow: "hidden",
          }}
        >
          <header
            style={{
              background: "#111827",
              color: "#fff",
              padding: "12px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <div>
              <strong style={{ display: "block", fontSize: "0.95rem" }}>
                Trợ lý VeloAxis
              </strong>
              <small style={{ color: "#9ca3af", fontSize: "0.75rem" }}>
                Tra cứu giá niêm yết, tồn kho &amp; voucher thực
              </small>
            </div>
            <button type="button" onClick={restart}>Bắt đầu lại</button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Thu gọn chatbot"
              style={{
                background: "transparent",
                color: "#fff",
                border: "none",
                fontSize: "1.2rem",
                cursor: "pointer",
              }}
            >
              ×
            </button>
          </header>

          <div
            style={{
              flex: 1,
              overflowY: "auto",
              padding: "12px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              background: "#f9fafb",
            }}
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.role === "USER" ? "flex-end" : "flex-start",
                  maxWidth: "90%",
                }}
              >
                <div
                  style={{
                    padding: "9px 12px",
                    borderRadius: "12px",
                    fontSize: "0.88rem",
                    background: m.role === "USER" ? "#ea580c" : "#fff",
                    color: m.role === "USER" ? "#fff" : "#111827",
                    border: m.role === "USER" ? "none" : "1px solid #e5e7eb",
                  }}
                >
                  {m.text}
                </div>
                {m.products && m.products.length > 0 && (
                  <div
                    style={{
                      display: "grid",
                      gap: "6px",
                      marginTop: "6px",
                    }}
                  >
                    {m.products.map((p) => (
                      <Link
                        key={p.slug}
                        to={`/products/${p.slug}`}
                        onClick={() => setOpen(false)}
                        style={{
                          display: "flex",
                          gap: "8px",
                          alignItems: "center",
                          padding: "8px",
                          background: "#fff",
                          borderRadius: "10px",
                          border: "1px solid #e5e7eb",
                          textDecoration: "none",
                          color: "#111827",
                          fontSize: "0.82rem",
                        }}
                      >
                        {p.image && (
                          <img
                            src={p.image}
                            alt={p.name}
                            style={{
                              width: "44px",
                              height: "44px",
                              objectFit: "cover",
                              borderRadius: "6px",
                            }}
                          />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <strong style={{ display: "block" }}>{p.name}</strong>
                          <span style={{ color: "#ea580c", fontWeight: 700 }}>
                            {money(p.list_price)}
                          </span>{" "}
                          <span style={{ color: p.in_stock ? "#059669" : "#dc2626" }}>
                            · {p.in_stock ? "Còn hàng" : "Hết hàng"}
                          </span>
                          {p.voucher_label && (
                            <div style={{ color: "#7c3aed", fontSize: "0.74rem" }}>
                              🎟 {p.voucher_label}
                            </div>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {busy && (
              <div style={{ fontSize: "0.82rem", color: "#6b7280" }}>
                Đang tra cứu dữ liệu...
              </div>
            )}
          </div>

          <div
            style={{
              padding: "6px 10px",
              display: "flex",
              gap: "6px",
              flexWrap: "wrap",
              borderTop: "1px solid #f3f4f6",
              background: "#fff",
            }}
          >
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={busy}
                onClick={() => void send(s)}
                style={{
                  fontSize: "0.75rem",
                  padding: "4px 8px",
                  borderRadius: "999px",
                  border: "1px solid #fed7aa",
                  background: "#fff7ed",
                  color: "#c2410c",
                  cursor: "pointer",
                }}
              >
                {s}
              </button>
            ))}
          </div>

          <form
            onSubmit={onSubmit}
            style={{
              display: "flex",
              gap: "6px",
              padding: "10px",
              borderTop: "1px solid #e5e7eb",
              background: "#fff",
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Hỏi về xe đạp, giá, khuyến mãi..."
              disabled={busy}
              style={{
                flex: 1,
                padding: "8px 10px",
                borderRadius: "8px",
                border: "1px solid #d1d5db",
                fontSize: "0.88rem",
              }}
            />
            <button
              type="submit"
              className="button primary"
              disabled={busy || !input.trim()}
              style={{ padding: "8px 14px" }}
            >
              Gửi
            </button>
          </form>
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            background: "#ea580c",
            color: "#fff",
            border: "none",
            borderRadius: "999px",
            padding: "12px 18px",
            fontWeight: 700,
            boxShadow: "0 10px 25px rgba(234,88,12,0.35)",
            cursor: "pointer",
          }}
        >
          💬 Chat với VeloAxis
        </button>
      )}
    </div>
  );
}
