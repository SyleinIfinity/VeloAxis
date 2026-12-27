const allowedPathPattern =
  /^\/(?:checkout|account(?:\/(?:orders|address|favorites|vouchers))?|products|promotions|khuyen-mai|admin(?:\/.*)?)(?:[/?]|$)/;

export function sanitizeReturnPath(candidate: unknown): string | undefined {
  if (typeof candidate !== "string") return undefined;
  const trimmed = candidate.trim();
  if (!trimmed || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return undefined;
  }
  return allowedPathPattern.test(trimmed) ? trimmed : undefined;
}

export function returnPath(
  state: unknown,
  searchParams?: URLSearchParams,
): string | undefined {
  const fromState = sanitizeReturnPath(
    (state as { from?: unknown } | null)?.from,
  );
  if (fromState) return fromState;
  if (searchParams) {
    return sanitizeReturnPath(searchParams.get("return_to"));
  }
  return undefined;
}
