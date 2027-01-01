import { useSyncExternalStore } from "react";
import type { CartLine } from "@veloaxis/domain/order-model";

export const MAX_PER_SKU = 10;

/** Giỏ của khách đã đăng nhập nằm trên máy chủ; giỏ vãng lai nằm trong trình duyệt. */
export interface ServerCartState {
  owner: string;
  status: "loading" | "ready" | "error";
  version: number;
  items: ServerCartItem[];
  lines: CartLine[];
  busy: boolean;
  notice: string;
  /** Dòng giỏ tạm chưa đồng bộ được, giữ riêng cho đúng tài khoản. */
  held: (CartLine & { reason: string })[];
}
export interface ServerCartItem extends CartLine {
  product_name: string | null;
  color: string | null;
  size: string | null;
  image: string | null;
  unit_price: number | null;
  unavailable_reason: string | null;
}
export interface CartRemote {
  add: (variantId: string, quantity: number) => void;
  change: (variantId: string, patch: { quantity?: number; selected?: boolean }) => void;
  /** Tăng giảm trên số lượng mới nhất tại lúc gửi, không phải số đang hiển thị. */
  step: (variantId: string, delta: number) => void;
  remove: (variantId: string) => void;
  selectAll: (selected: boolean) => void;
  clear: () => void;
  reload: () => Promise<void>;
  dismissHeld: () => void;
}

const storageKey = "veloaxis.cart";
const empty: CartLine[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached = empty;
let open = false;
// "pending": đang chờ phiên, chưa hiện giỏ của ai. null: giỏ vãng lai.
let server: ServerCartState | "pending" | null = null;
let remote: CartRemote | null = null;
// Hàng bấm thêm khi chưa biết giỏ của ai: chờ xác định xong mới ghi.
let waiting: [string, number][] = [];

const isLine = (line: unknown): line is CartLine => {
  const { variant_id, quantity } = (line ?? {}) as Partial<CartLine>;
  return (
    typeof variant_id === "string" &&
    Number.isSafeInteger(quantity) &&
    quantity! > 0
  );
};

function read(): CartLine[] {
  if (server) return server === "pending" ? empty : server.lines;
  return readGuestCart();
}

export function readGuestCart(): CartLine[] {
  const raw = localStorage.getItem(storageKey);
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const value: unknown = JSON.parse(raw ?? "[]");
    cached = Array.isArray(value)
      ? value
          .filter(isLine)
          .map((item) => ({ ...item, selected: item.selected ?? true }))
      : empty;
  } catch {
    cached = empty;
  }
  return cached;
}

const emit = () => listeners.forEach((listener) => listener());
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
export function setServerCart(
  next: ServerCartState | "pending" | null,
  actions: CartRemote | null = null,
) {
  server = next;
  remote = actions;
  if (next === null || (next !== "pending" && next.status === "ready")) {
    const queued = waiting;
    waiting = [];
    queued.forEach(([variantId, quantity]) => addToCart(variantId, quantity));
  }
  emit();
}
export function writeGuestCart(lines: CartLine[]) {
  write(lines);
}
function write(lines: CartLine[]) {
  localStorage.setItem(storageKey, JSON.stringify(lines));
  emit();
}

export function setQuantity(variantId: string, quantity: number) {
  const capped = Math.min(quantity, MAX_PER_SKU);
  if (remote) {
    if (capped > 0) remote.change(variantId, { quantity: capped });
    else remote.remove(variantId);
    return;
  }
  write(
    capped > 0
      ? read().map((line) =>
          line.variant_id === variantId ? { ...line, quantity: capped } : line,
        )
      : read().filter((line) => line.variant_id !== variantId),
  );
}

export function stepQuantity(variantId: string, delta: number) {
  if (remote) return remote.step(variantId, delta);
  const line = read().find((item) => item.variant_id === variantId);
  if (line) setQuantity(variantId, Math.max(1, line.quantity + delta));
}

export function toggleCartSelection(variantId: string, selected?: boolean) {
  if (remote) {
    const line = read().find((item) => item.variant_id === variantId);
    remote.change(variantId, { selected: selected ?? !line?.selected });
    return;
  }
  write(
    read().map((line) =>
      line.variant_id === variantId
        ? { ...line, selected: selected ?? !(line.selected ?? true) }
        : line,
    ),
  );
}

export function toggleAllCartSelection(selected: boolean) {
  if (remote) return remote.selectAll(selected);
  write(read().map((line) => ({ ...line, selected })));
}

export function clearCart() {
  if (remote) return remote.clear();
  write([]);
}

export function reloadCart() {
  return remote?.reload() ?? Promise.resolve();
}

export function dismissHeld() {
  remote?.dismissHeld();
}

export function addToCart(variantId: string, quantity: number) {
  // Ghi ngay lúc này sẽ đè mất giỏ vãng lai đang được ẩn.
  if (server === "pending") return void waiting.push([variantId, quantity]);
  if (remote) return remote.add(variantId, quantity);
  const current = read().find((line) => line.variant_id === variantId);
  if (current) setQuantity(variantId, current.quantity + quantity);
  else
    write([
      ...read(),
      {
        variant_id: variantId,
        quantity: Math.min(quantity, MAX_PER_SKU),
        selected: true,
      },
    ]);
}

export function removeOrdered(ordered: CartLine[]) {
  // Máy chủ đã xóa dòng đã mua trong giao dịch tạo đơn; chỉ cần đọc lại.
  if (remote) return void remote.reload();
  write(
    read().flatMap((line) => {
      const bought =
        ordered.find((item) => item.variant_id === line.variant_id)?.quantity ?? 0;
      return line.quantity > bought
        ? [{ ...line, quantity: line.quantity - bought }]
        : [];
    }),
  );
}

export function setCartOpen(value: boolean) {
  open = value;
  emit();
}
export const useCartLines = () => useSyncExternalStore(subscribe, read);
export const useSelectedCartLines = () =>
  useCartLines().filter((line) => line.selected !== false);
export const useServerCart = () => useSyncExternalStore(subscribe, () => server);
export const useCartOpen = () => useSyncExternalStore(subscribe, () => open);
