import { useSyncExternalStore } from "react";
import type { CartLine } from "@veloaxis/domain/order-model";

export const MAX_PER_SKU = 10;

const storageKey = "veloaxis.cart";
const empty: CartLine[] = [];
const listeners = new Set<() => void>();
let cachedRaw: string | null = null;
let cached = empty;
let open = false;

const isLine = (line: unknown): line is CartLine => {
  const { variant_id, quantity } = (line ?? {}) as Partial<CartLine>;
  return (
    typeof variant_id === "string" &&
    Number.isSafeInteger(quantity) &&
    quantity! > 0
  );
};

function read(): CartLine[] {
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
function write(lines: CartLine[]) {
  localStorage.setItem(storageKey, JSON.stringify(lines));
  emit();
}

export function setQuantity(variantId: string, quantity: number) {
  const capped = Math.min(quantity, MAX_PER_SKU);
  write(
    capped > 0
      ? read().map((line) =>
          line.variant_id === variantId ? { ...line, quantity: capped } : line,
        )
      : read().filter((line) => line.variant_id !== variantId),
  );
}

export function toggleCartSelection(variantId: string, selected?: boolean) {
  write(
    read().map((line) =>
      line.variant_id === variantId
        ? { ...line, selected: selected ?? !(line.selected ?? true) }
        : line,
    ),
  );
}

export function toggleAllCartSelection(selected: boolean) {
  write(read().map((line) => ({ ...line, selected })));
}

export function addToCart(variantId: string, quantity: number) {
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
export const useCartOpen = () => useSyncExternalStore(subscribe, () => open);
