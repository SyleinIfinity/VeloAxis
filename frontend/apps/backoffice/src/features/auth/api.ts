import { api, extractApiError, resultData, mutationHeaders } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";

export type InternalMe = components["schemas"]["InternalMe"];
type LoginPayload = components["schemas"]["LoginRequest"];

export async function fetchInternalMe(signal?: AbortSignal): Promise<InternalMe | null> {
  const { data, error, response } = await api.GET("/api/v1/internal/me", { signal, cache: "no-store" });
  if (response.status === 401) return null;
  if (!response.ok || !data) {
    throw extractApiError(
      error,
      response.status,
      "Không thể tải thông tin tài khoản nội bộ.",
    );
  }
  return data;
}

export async function loginInternal(body: LoginPayload): Promise<InternalMe> {
  const { data, error, response } = await api.POST("/api/v1/internal/auth/login", {
    body,
  });
  if (!response.ok || !data) {
    throw extractApiError(
      error,
      response.status,
      "Tên đăng nhập nội bộ hoặc mật khẩu không đúng.",
    );
  }
  return data;
}

export async function logoutInternal(): Promise<void> {
  await api.POST("/api/v1/internal/auth/logout");
}

export async function forgotInternalPassword(email: string) {
  return resultData(
    await api.POST("/api/v1/internal/auth/password/forgot", {
      body: { email },
    }),
    "Không gửi được yêu cầu khôi phục mật khẩu nội bộ.",
  );
}

export async function resetInternalPassword(
  body: components["schemas"]["ResetPasswordRequest"],
) {
  return resultData(
    await api.POST("/api/v1/internal/auth/password/reset", { body }),
    "Không thể đặt lại mật khẩu nội bộ.",
  );
}

export async function changeInternalPassword(
  body: components["schemas"]["InternalChangePasswordRequest"],
) {
  return resultData(
    await api.POST("/api/v1/internal/me/password", {
      body,
      headers: mutationHeaders,
    }),
    "Không thể cập nhật mật khẩu nội bộ.",
  );
}
