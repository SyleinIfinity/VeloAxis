import { api, extractApiError, resultData, mutationHeaders } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";

export type InternalMe = components["schemas"]["InternalMe"];
type LoginPayload = components["schemas"]["LoginRequest"];

export async function fetchInternalMe(signal?: AbortSignal): Promise<InternalMe | null> {
  const timeout = AbortSignal.timeout(15_000);
  const { data, error, response } = await api.GET("/api/v1/internal/me", {
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout, cache: "no-store",
  });
  if (response.status === 401 || response.status === 403) return null;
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
  const { response, error } = await api.POST("/api/v1/internal/auth/logout", {
    headers: mutationHeaders, signal: AbortSignal.timeout(15_000),
  });
  if (response.status !== 204) {
    throw extractApiError(error, response.status, "Chưa thể đăng xuất.");
  }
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
