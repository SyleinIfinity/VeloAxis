import { api, extractApiError, mutationHeaders } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";

export type Promotion = components["schemas"]["PromotionDTO"];
export type WalletVoucher = components["schemas"]["WalletVoucherDTO"];
export type VoucherStatus = WalletVoucher["status"];

export async function fetchPromotions() {
  const { data, error, response } = await api.GET("/api/v1/promotions");
  if (!response.ok || !data)
    throw extractApiError(error, response.status, "Chưa tải được khuyến mãi.");
  return data;
}

export async function claimVoucher(releaseId: string) {
  const { data, error, response } = await api.POST(
    "/api/v1/promotions/{release_id}/claim",
    {
      params: { path: { release_id: releaseId } },
      headers: mutationHeaders,
    },
  );
  if (!response.ok || !data)
    throw extractApiError(
      error,
      response.status,
      "Chưa thu thập được voucher.",
    );
  return data;
}

export async function fetchWallet(status: VoucherStatus, page = 1) {
  const { data, error, response } = await api.GET("/api/v1/me/vouchers", {
    params: { query: { status, page, page_size: 20 } },
  });
  if (!response.ok || !data)
    throw extractApiError(error, response.status, "Chưa tải được ví voucher.");
  return data;
}
