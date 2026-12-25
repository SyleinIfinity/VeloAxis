import { api, extractApiError, mutationHeaders } from "../../shared/api/client";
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

export async function registerAccount(body: RegisterPayload): Promise<UserMe> {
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

export async function updateMeAccount(body: UpdateMePayload): Promise<UserMe> {
  const { data, error, response } = await api.PATCH("/api/v1/me", {
    body,
    headers: mutationHeaders,
  });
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
  intent: "login" | "register" | "link",
  returnTo?: string,
): string {
  const params = new URLSearchParams({ intent });
  const safeReturnTo = sanitizeReturnPath(returnTo);
  if (safeReturnTo) params.set("return_to", safeReturnTo);
  return `/api/v1/auth/${provider}?${params.toString()}`;
}

export type OtpPurpose = "register" | "password" | "verify";

function resultData<T>(
  result: { data?: T; error?: unknown; response: Response },
  fallback: string,
): T {
  if (!result.response.ok || !result.data)
    throw extractApiError(result.error, result.response.status, fallback);
  return result.data;
}

export async function sendOtp(purpose: OtpPurpose, email: string) {
  const options = { headers: mutationHeaders };
  const result =
    purpose === "register"
      ? await api.POST("/api/v1/auth/register/send-otp", { body: { email } })
      : purpose === "verify"
        ? await api.POST("/api/v1/me/email/verification", options)
        : await api.POST("/api/v1/me/password/send-otp", options);
  return resultData(result, "Không gửi được mã. Vui lòng thử lại.");
}

export async function verifyEmail(otp_code: string) {
  return resultData(
    await api.POST("/api/v1/me/email/verify", {
      body: { otp_code },
      headers: mutationHeaders,
    }),
    "Không thể xác minh email.",
  );
}

export async function changePassword(
  body: components["schemas"]["ChangePasswordRequest"],
) {
  return resultData(
    await api.POST("/api/v1/me/password", {
      body,
      headers: mutationHeaders,
    }),
    "Không thể lưu mật khẩu.",
  );
}

export async function unlinkProvider(provider: OAuthProvider) {
  return resultData(
    await api.DELETE("/api/v1/me/social/{provider}", {
      params: { path: { provider } },
      headers: mutationHeaders,
    }),
    "Không thể hủy liên kết.",
  );
}

export async function forgotPassword(email: string) {
  return resultData(
    await api.POST("/api/v1/auth/password/forgot", {
      body: { email },
    }),
    "Không gửi được yêu cầu. Vui lòng thử lại.",
  );
}

export async function resetPassword(
  body: components["schemas"]["ResetPasswordRequest"],
) {
  return resultData(
    await api.POST("/api/v1/auth/password/reset", { body }),
    "Không thể đặt lại mật khẩu.",
  );
}
