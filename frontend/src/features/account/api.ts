import { api, extractApiError } from "../../shared/api/client";
import type { components } from "../../shared/api/generated/schema";

export type Address = components["schemas"]["AddressDTO"];
export type AddressInput = components["schemas"]["AddressInput"];
export type Province = components["schemas"]["Province"];
export type Favorite = components["schemas"]["FavoriteDTO"];
export const mutationHeaders = { "X-Requested-With": "VeloAxis" };

export async function listAddresses(signal?: AbortSignal) {
  const { data, error, response } = await api.GET("/api/v1/me/addresses", {
    signal,
  });
  if (!data || !response.ok)
    throw extractApiError(error, response.status, "Chưa tải được địa chỉ.");
  return data;
}
export async function listLocations(signal?: AbortSignal) {
  const { data, error, response } = await api.GET("/api/v1/locations", {
    signal,
  });
  if (!data || !response.ok)
    throw extractApiError(error, response.status, "Chưa tải được tỉnh/phường.");
  return data;
}
export async function saveAddress(body: AddressInput, id?: string) {
  const result = id
    ? await api.PUT("/api/v1/me/addresses/{address_id}", {
        params: { path: { address_id: id } },
        body,
        headers: mutationHeaders,
      })
    : await api.POST("/api/v1/me/addresses", {
        body,
        headers: mutationHeaders,
      });
  if (!result.data || !result.response.ok)
    throw extractApiError(
      result.error,
      result.response.status,
      "Chưa lưu được địa chỉ.",
    );
  return result.data;
}
export async function defaultAddress(id: string) {
  const { data, error, response } = await api.PUT(
    "/api/v1/me/addresses/{address_id}/default",
    { params: { path: { address_id: id } }, headers: mutationHeaders },
  );
  if (!data || !response.ok)
    throw extractApiError(error, response.status, "Chưa đổi được mặc định.");
  return data;
}
export async function deleteAddress(id: string) {
  const { error, response } = await api.DELETE(
    "/api/v1/me/addresses/{address_id}",
    { params: { path: { address_id: id } }, headers: mutationHeaders },
  );
  if (!response.ok)
    throw extractApiError(error, response.status, "Chưa xóa được địa chỉ.");
}
export async function listFavorites(signal?: AbortSignal) {
  const { data, error, response } = await api.GET("/api/v1/me/favorites", {
    signal,
  });
  if (!data || !response.ok)
    throw extractApiError(error, response.status, "Chưa tải được yêu thích.");
  return data;
}
export async function changeFavorite(id: string, saving: boolean) {
  const options = {
    params: { path: { variant_id: id } },
    headers: mutationHeaders,
  };
  const { error, response } = saving
    ? await api.POST("/api/v1/me/favorites/{variant_id}", options)
    : await api.DELETE("/api/v1/me/favorites/{variant_id}", options);
  if (!response.ok)
    throw extractApiError(
      error,
      response.status,
      "Chưa cập nhật được yêu thích.",
    );
}
