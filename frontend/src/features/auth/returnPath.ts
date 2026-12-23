// Chỉ cho quay lại các luồng nội bộ được cho phép sau đăng nhập.
export function returnPath(state: unknown): string | undefined {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && /^\/(?:checkout|account\/orders|admin)(?:[/?]|$)/.test(from)
    ? from
    : undefined;
}
