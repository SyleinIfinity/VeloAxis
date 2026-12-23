// Chỉ cho quay lại các trang checkout và đơn hàng nội bộ.
export function returnPath(state: unknown): string | undefined {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && /^\/(?:checkout|account\/orders)(?:[/?]|$)/.test(from)
    ? from
    : undefined;
}
