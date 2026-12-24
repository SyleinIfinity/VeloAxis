import { api, extractApiError } from "../../shared/api/client";
import type { components } from "../../shared/api/generated/schema";
import { sanitizeReturnPath } from "./returnPath";

export type UserMe = components["schemas"]["UserMe"];
export type DefaultAddress = components["schemas"]["DefaultAddress"];
export type AuthProviders = components["schemas"]["AuthProvidersResponse"];
export type RegisterPayload = components["schemas"]["RegisterRequest"];
export type LoginPayload = components["schemas"]["LoginRequest"];
export type UpdateMePayload = components["schemas"]["UpdateMeRequest"];
export type OAuthProvider = "google" | "facebook";

export async function fetchMe(): Promise<UserMe | null> {
  const { data, error, response } = await api.GET("/api/v1/me");
  if (response.status === 401) return null;
  if (!response.ok || !data) {
    throw extractApiError(
      error,
      response.status,
      "Không thể tải thông tin tài khoản.",
    );
  }
  return data;
}

export async function fetchAuthProviders(): Promise<AuthProviders> {
  const { data, response } = await api.GET("/api/v1/auth/providers");
  if (!response.ok || !data) return { google: false, facebook: false };
  return data;
}

export async function registerAccount(
  body: RegisterPayload,
): Promise<UserMe> {
  const { data, error, response } = await api.POST("/api/v1/auth/register", {
    body,
  });
  if (!response.ok || !data) {
    throw extractApiError(
      error,
      response.status,
      "Không thể tạo tài khoản. Vui lòng thử lại.",
    );
  }
  return data;
}

export async function loginAccount(body: LoginPayload): Promise<UserMe> {
  const { data, error, response } = await api.POST("/api/v1/auth/login", {
    body,
  });
  if (!response.ok || !data) {
    throw extractApiError(
      error,
      response.status,
      "Tên đăng nhập hoặc mật khẩu không đúng.",
    );
  }
  return data;
}

export async function logoutAccount(): Promise<void> {
  await api.POST("/api/v1/auth/logout");
}

export async function updateMeAccount(
  body: UpdateMePayload,
): Promise<UserMe> {
  const { data, error, response } = await api.PATCH("/api/v1/me", { body });
  if (!response.ok || !data) {
    throw extractApiError(
      error,
      response.status,
      "Không thể cập nhật thông tin tài khoản.",
    );
  }
  return data;
}

export function buildOAuthUrl(
  provider: OAuthProvider,
  intent: "login" | "register",
  returnTo?: string,
): string {
  const params = new URLSearchParams({ intent });
  const safeReturnTo = sanitizeReturnPath(returnTo);
  if (safeReturnTo) params.set("return_to", safeReturnTo);
  return `/api/v1/auth/${provider}?${params.toString()}`;
}
