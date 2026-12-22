// Chỉ cho quay lại các trang checkout nội bộ.
export function returnPath(state: unknown): string | undefined {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && /^\/checkout(?:[/?]|$)/.test(from)
    ? from
    : undefined;
}
