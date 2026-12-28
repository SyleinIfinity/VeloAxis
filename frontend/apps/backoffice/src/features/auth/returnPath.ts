export function returnPath(state: unknown, params: URLSearchParams) {
  const value = (state as { from?: unknown } | null)?.from ?? params.get("return_to");
  if (typeof value !== "string" || !/^\/(admin|staff)([/?]|$)/.test(value) || value.includes("\\")) {
    return undefined;
  }
  const url = new URL(value, window.location.origin);
  if (url.origin !== window.location.origin) return undefined;
  if (url.pathname === "/staff" || /^\/admin(\/|$)/.test(url.pathname)) {
    return url.pathname + url.search;
  }
}
