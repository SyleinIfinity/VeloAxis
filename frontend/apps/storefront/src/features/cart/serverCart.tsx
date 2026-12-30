import { api, extractApiError, mutationHeaders, type ApiError } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { useEffect, useLayoutEffect } from "react";
import { useAuth } from "../auth/AuthContext";
import { isLocalCatalog } from "../catalog/api/repository";
import {
  readGuestCart,
  setServerCart,
  reloadCart,
  writeGuestCart,
  MAX_PER_SKU,
  type CartRemote,
  type ServerCartState,
} from "./cart";

type CartDTO = components["schemas"]["CartDTO"];
type Held = ServerCartState["held"][number];
type Pending = Omit<Held, "reason"> & { reason?: string };

// Trước khi biết phiên thì không hiện giỏ của bất kỳ ai.
if (!isLocalCatalog) setServerCart("pending");

const messages: [string, string][] = [
  ["CART_VERSION_CONFLICT", "Giỏ hàng đã thay đổi ở nơi khác. Đã tải lại bản mới nhất, vui lòng thao tác lại."],
  ["OUT_OF_STOCK", "Không đủ hàng cho số lượng này."],
  ["PRODUCT_UNAVAILABLE", "Sản phẩm đã ngừng bán."],
  ["INVALID_QUANTITY", "Mỗi sản phẩm tối đa 10 trong giỏ."],
];
const errorText = (error: unknown) => {
  const raw = error ? `${(error as ApiError).code} ${(error as ApiError).message}` : "";
  return (
    messages.find(([code]) => raw.includes(code))?.[1] ??
    "Chưa cập nhật được giỏ hàng. Vui lòng thử lại."
  );
};

// Phần giỏ vãng lai đang chờ gộp được gắn với đúng tài khoản đã đăng nhập.
const pendingKey = (owner: string) => `veloaxis.cart.pending:${owner}`;
function readPending(owner: string): Pending[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(pendingKey(owner)) ?? "[]");
    return Array.isArray(value) ? (value as Pending[]) : [];
  } catch {
    return [];
  }
}
function writePending(owner: string, lines: Pending[]) {
  if (lines.length) localStorage.setItem(pendingKey(owner), JSON.stringify(lines));
  else localStorage.removeItem(pendingKey(owner));
}
function claimGuestCart(owner: string) {
  const guest = readGuestCart();
  if (!guest.length) return;
  const merged = new Map(readPending(owner).map((line) => [line.variant_id, line]));
  for (const line of guest) {
    const old = merged.get(line.variant_id);
    merged.set(line.variant_id, {
      variant_id: line.variant_id,
      quantity: Math.max(line.quantity, old?.quantity ?? 0),
      selected: line.selected !== false,
    });
  }
  writePending(owner, [...merged.values()]);
  writeGuestCart([]);
}

function connect(owner: string) {
  const abort = new AbortController();
  let queue = Promise.resolve();
  let waiting = 0;
  let state: ServerCartState = {
    owner,
    status: "loading",
    version: 0,
    items: [],
    lines: [],
    busy: true,
    notice: "",
    held: [],
  };
  const update = (patch: Partial<ServerCartState>) => {
    // Đã đổi phiên thì bỏ mọi kết quả đến muộn.
    if (abort.signal.aborted) return;
    state = { ...state, ...patch };
    setServerCart(state, remote);
  };
  const apply = (cart: CartDTO) =>
    update({
      status: "ready",
      version: cart.version,
      items: cart.items,
      lines: cart.items.map(({ variant_id, quantity, selected }) => ({ variant_id, quantity, selected })),
    });
  const run = (task: () => Promise<void>) => {
    waiting += 1;
    update({ busy: true });
    queue = queue.then(async () => {
      if (!abort.signal.aborted) await task();
      waiting -= 1;
      update({ busy: waiting > 0 });
    });
    return queue;
  };

  type Result = { data?: CartDTO; error?: unknown; response: Response };
  async function unwrap(request: Promise<Result>) {
    const { data, error, response } = await request;
    if (!data || !response.ok) throw extractApiError(error, response.status, "Chưa tải được giỏ hàng.");
    return data;
  }
  const load = async () => {
    const cart = await unwrap(api.GET("/api/v1/me/cart", { signal: abort.signal }));
    apply(cart);
    return cart;
  };
  const write = () => ({
    params: { header: { "X-Cart-Version": state.version } },
    headers: mutationHeaders,
    signal: abort.signal,
  });

  // Bỏ dòng máy chủ đã có đủ (ví dụ lần gộp trước thành công nhưng mất phản hồi).
  function outstanding(cart: CartDTO) {
    const left = readPending(owner).filter(
      (line) =>
        line.reason ||
        !cart.items.some((item) => item.variant_id === line.variant_id && item.quantity >= line.quantity),
    );
    writePending(owner, left);
    return left;
  }

  async function merge(cart: CartDTO) {
    const send = outstanding(cart).filter((line) => !line.reason);
    if (send.length) {
      const result = await unwrap(
        api.POST("/api/v1/me/cart/merge", {
          ...write(),
          body: {
            items: send.map(({ variant_id, quantity, selected }) => ({
              variant_id,
              quantity,
              selected: selected !== false,
            })),
          },
        }),
      );
      const synced = new Set(result.synced_variant_ids);
      const rejected = new Map(result.rejected?.map((item) => [item.variant_id, item.reason]));
      writePending(
        owner,
        readPending(owner)
          .filter((line) => !synced.has(line.variant_id))
          .map((line) => ({ ...line, reason: rejected.get(line.variant_id) ?? line.reason })),
      );
      apply(result);
    }
  }

  const showHeld = () =>
    update({ held: readPending(owner).filter((line): line is Held => Boolean(line.reason)) });

  async function sync() {
    try {
      await merge(await load());
    } catch {
      if (abort.signal.aborted) return;
      try {
        // Đọc lại trước: có thể máy chủ đã nhận lần gộp vừa rồi.
        const cart = await load();
        if (outstanding(cart).some((line) => !line.reason))
          update({ notice: "Chưa đồng bộ được giỏ tạm. Mở lại trang để thử lại." });
      } catch {
        update({ status: "error", notice: "Chưa tải được giỏ hàng." });
      }
    }
    showHeld();
  }

  const change = (request: () => Promise<Result>) =>
    void run(async () => {
      update({ notice: "" });
      try {
        apply(await unwrap(request()));
      } catch (error) {
        if (abort.signal.aborted) return;
        await load().catch(() => update({ status: "error" }));
        update({ notice: errorText(error) });
      }
    });

  // Ô chọn đổi ngay trên màn hình; máy chủ từ chối thì lần đọc lại sẽ trả về như cũ.
  const preview = (selected: boolean, only?: string) => {
    const set = <T extends { variant_id: string }>(line: T) =>
      !only || line.variant_id === only ? { ...line, selected } : line;
    update({ items: state.items.map(set), lines: state.lines.map(set) });
  };

  const remote: CartRemote = {
    add: (variant_id, quantity) =>
      change(() => api.POST("/api/v1/me/cart/items", { ...write(), body: { variant_id, quantity } })),
    change: (variant_id, patch) => {
      if (patch.selected !== undefined) preview(patch.selected, variant_id);
      change(() => {
        const options = write();
        return api.PATCH("/api/v1/me/cart/items/{variant_id}", {
          ...options,
          params: { ...options.params, path: { variant_id } },
          body: patch,
        });
      });
    },
    step: (variant_id, delta) =>
      change(() => {
        const options = write();
        const current = state.items.find((item) => item.variant_id === variant_id)?.quantity ?? 0;
        return api.PATCH("/api/v1/me/cart/items/{variant_id}", {
          ...options,
          params: { ...options.params, path: { variant_id } },
          body: { quantity: Math.min(MAX_PER_SKU, Math.max(1, current + delta)) },
        });
      }),
    remove: (variant_id) =>
      change(() => {
        const options = write();
        return api.DELETE("/api/v1/me/cart/items/{variant_id}", {
          ...options,
          params: { ...options.params, path: { variant_id } },
        });
      }),
    selectAll: (selected) => {
      preview(selected);
      change(() => api.PATCH("/api/v1/me/cart/selection", { ...write(), body: { selected } }));
    },
    clear: () => change(() => api.DELETE("/api/v1/me/cart", write())),
    reload: () => run(sync),
    dismissHeld: () => {
      writePending(owner, readPending(owner).filter((line) => !line.reason));
      showHeld();
    },
  };

  // Gắn giỏ tạm với tài khoản ngay, kể cả khi lần tải giỏ đầu tiên lỗi.
  claimGuestCart(owner);
  setServerCart(state, remote);
  void run(sync);
  return {
    close: () => abort.abort(),
  };
}

/** Nối giỏ với phiên đăng nhập. CartDrawer đặt một lần. */
export function CartSync() {
  const { user, isLoading } = useAuth();
  const owner = user?.role === "CUSTOMER" ? user.id : null;
  useLayoutEffect(() => {
    if (isLocalCatalog) return;
    if (isLoading) return setServerCart("pending");
    if (!owner) return setServerCart(null);
    const connection = connect(owner);
    return () => {
      connection.close();
      setServerCart("pending");
    };
  }, [owner, isLoading]);

  // Quay lại tab thì đọc giỏ mới nhất.
  useEffect(() => {
    if (isLocalCatalog || !owner) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void reloadCart();
    };
    document.addEventListener("visibilitychange", refresh);
    return () => document.removeEventListener("visibilitychange", refresh);
  }, [owner]);
  return null;
}
