import type { QueryClient } from "@tanstack/react-query";
import { api, mutationHeaders, resultData } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";

export type Promotion = components["schemas"]["PromotionDTO"];
export type WalletVoucher = components["schemas"]["WalletVoucherDTO"];
export type VoucherStatus = WalletVoucher["status"];

export const walletKeys = {
  customer: (customerId: string) => ["vouchers", customerId] as const,
  page: (
    customerId: string,
    status: VoucherStatus,
    page: number,
    pageSize = 20,
  ) =>
    [
      ...walletKeys.customer(customerId),
      "page",
      status,
      page,
      pageSize,
    ] as const,
  checkout: (customerId: string) =>
    [...walletKeys.customer(customerId), "checkout", "AVAILABLE"] as const,
};

export function refreshWallet(client: QueryClient, customerId: string) {
  return client.invalidateQueries({
    queryKey: walletKeys.customer(customerId),
  });
}

const statuses: VoucherStatus[] = ["AVAILABLE", "HELD", "USED", "EXPIRED"];
const text = (value: unknown) => typeof value === "string" && !!value.trim();
const count = (value: number) => Number.isSafeInteger(value) && value >= 0;
const date = (value: string) =>
  text(value) && Number.isFinite(Date.parse(value));

// Validate the fields used by both the list and the conditions dialog.
function validCard(card: Promotion | WalletVoucher) {
  const rule = card?.rule;
  const scope = card?.scope;
  return (
    text(card?.id) &&
    text(card.title) &&
    date(card.starts_at) &&
    (rule?.discount_type === "PERCENT" || rule?.discount_type === "FIXED") &&
    count(rule.discount_value) &&
    rule.discount_value > 0 &&
    count(rule.min_spend_amount) &&
    (rule.max_discount_amount === null || count(rule.max_discount_amount)) &&
    ["ALL", "CATEGORY", "PRODUCT", "VARIANT"].includes(scope?.scope_type) &&
    Array.isArray(scope.scope_ids) &&
    scope.scope_ids.every(text) &&
    (scope.items === undefined ||
      (Array.isArray(scope.items) &&
        scope.items.every((item) => text(item?.id) && text(item.name))))
  );
}

function validVoucher(item: WalletVoucher) {
  return (
    validCard(item) &&
    text(item.release_id) &&
    text(item.voucher_code) &&
    (item.channel === "PUBLIC" || item.channel === "TARGETED") &&
    statuses.includes(item.status) &&
    date(item.expires_at) &&
    (item.order_id == null || text(item.order_id))
  );
}

export async function fetchPromotions(signal?: AbortSignal) {
  const message = "Chưa tải được khuyến mãi.";
  const data = resultData(
    await api.GET("/api/v1/promotions", { signal }),
    message,
  );
  if (
    !Array.isArray(data) ||
    !data.every(
      (item) =>
        validCard(item) &&
        !("channel" in item && item.channel !== "PUBLIC") &&
        !("release_id" in item) &&
        !("voucher_code" in item) &&
        date(item.ends_at) &&
        typeof item.description === "string" &&
        (item.promo_code == null || typeof item.promo_code === "string") &&
        typeof item.claimed_by_me === "boolean" &&
        count(item.quota) &&
        item.quota > 0 &&
        count(item.remaining_quota) &&
        item.remaining_quota <= item.quota,
    )
  )
    throw new Error(message);
  return data;
}

export async function claimVoucher(releaseId: string) {
  const message = "Chưa xác nhận được kết quả thu thập voucher.";
  const data = resultData(
    await api.POST("/api/v1/promotions/{release_id}/claim", {
      params: { path: { release_id: releaseId } },
      headers: mutationHeaders,
    }),
    message,
  );
  if (!validVoucher(data) || data.release_id !== releaseId)
    throw new Error(message);
  return data;
}

export async function fetchWallet(
  status: VoucherStatus,
  page = 1,
  pageSize = 20,
  signal?: AbortSignal,
) {
  const message = "Chưa tải được ví voucher.";
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  )
    throw new RangeError("Trang ví voucher không hợp lệ.");
  const data = resultData(
    await api.GET("/api/v1/me/vouchers", {
      params: { query: { status, page, page_size: pageSize } },
      signal,
    }),
    message,
  );
  const { items, total, counts } = data;
  if (
    !count(total) ||
    data.page !== page ||
    data.page_size !== pageSize ||
    !counts ||
    !statuses.every((key) => count(counts[key])) ||
    counts[status] !== total ||
    !Array.isArray(items) ||
    items.length !==
      Math.min(pageSize, Math.max(0, total - (page - 1) * pageSize)) ||
    !items.every((item) => validVoucher(item) && item.status === status) ||
    new Set(items.map((item) => item.id)).size !== items.length
  )
    throw new Error(message);
  return data;
}

// Checkout must either get the entire wallet or retry, including on pagination drift.
export async function fetchAvailableVouchers(
  signal?: AbortSignal,
  pageSize = 100,
) {
  const first = await fetchWallet("AVAILABLE", 1, pageSize, signal);
  const vouchers = [...first.items];
  const message = "Ví voucher đã thay đổi. Vui lòng tải lại.";
  for (let page = 2; (page - 1) * pageSize < first.total; page++) {
    const next = await fetchWallet("AVAILABLE", page, pageSize, signal);
    if (next.total !== first.total) throw new Error(message);
    vouchers.push(...next.items);
  }
  if (new Set(vouchers.map((item) => item.id)).size !== first.total)
    throw new Error(message);
  return vouchers;
}
