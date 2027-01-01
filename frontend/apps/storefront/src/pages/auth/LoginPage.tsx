import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import {
  buildOAuthUrl,
  fetchAuthProviders,
  loginAccount,
  type OAuthProvider,
} from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import { PasswordField } from "@veloaxis/ui/PasswordField";
import { returnPath } from "../../features/auth/returnPath";
import { SocialActions } from "../../features/auth/SocialActions";
import { ApiError } from "@veloaxis/api-client";
import { FormField } from "@veloaxis/ui/FormField";

function oauthErrorMessage(code: string | null, provider: string | null): string {
  const label =
    provider === "google"
      ? "Google"
      : provider === "facebook"
        ? "Facebook"
        : "mạng xã hội";
  switch (code) {
    case "email_exists":
      return "Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu, rồi mở Tài khoản → Liên kết đăng nhập.";
    case "not_registered":
      return `Tài khoản ${label} này chưa được đăng ký. Vui lòng chuyển sang trang Đăng ký.`;
    case "account_suspended":
      return "Tài khoản đang bị khóa.";
    case "cancelled":
      return `Bạn đã hủy đăng nhập bằng ${label}.`;
    case "provider_error":
    case "failed":
      return `Không thể hoàn tất đăng nhập bằng ${label}. Vui lòng thử lại.`;
    default:
      return "";
  }
}

export function LoginPage() {
  const { user, setUser } = useAuth();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const from = returnPath(state, searchParams);
  const loginReason = (state as { reason?: string } | null)?.reason;
  const [error, setError] = useState(() =>
    oauthErrorMessage(
      searchParams.get("oauth_error"),
      searchParams.get("provider"),
    ),
  );
  const [submitting, setSubmitting] = useState(false);

  const providersQuery = useQuery({
    queryKey: ["auth", "providers"],
    queryFn: fetchAuthProviders,
    staleTime: 60_000,
  });

  useEffect(() => {
    document.title = "Đăng nhập | VeloAxis";
  }, []);

  useEffect(() => {
    const nextMessage = oauthErrorMessage(
      searchParams.get("oauth_error"),
      searchParams.get("provider"),
    );
    if (nextMessage) setError(nextMessage);
  }, [searchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const data = new FormData(event.currentTarget);
    const username = String(data.get("username") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!username || !password) {
      setError("Nhập tên đăng nhập và mật khẩu.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const loggedIn = await loginAccount({ username, password });
      setUser(loggedIn);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Tên đăng nhập hoặc mật khẩu không đúng.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleOAuth(provider: OAuthProvider) {
    window.location.assign(buildOAuthUrl(provider, "login", from));
  }

  if (user) return <Navigate to={from ?? "/account"} replace />;

  const providers = providersQuery.data ?? { google: false, facebook: false };

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <h1 id="login-title">Đăng nhập</h1>
      {loginReason === "expired" && (
        <p className="form-alert" role="status">
          Phiên quản trị đã kết thúc. Vui lòng đăng nhập lại để tiếp tục.
        </p>
      )}
      {loginReason === "required" && (
        <p className="auth-note">
          Vui lòng đăng nhập để truy cập khu vực quản trị.
        </p>
      )}

      <form
        className="account-form"
        onSubmit={(event) => void handleSubmit(event)}
        onChange={() => setError("")}
      >
        <FormField
          label="Tên đăng nhập"
          name="username"
          autoComplete="username"
          required
          disabled={submitting}
        />
        <PasswordField
          label="Mật khẩu"
          name="password"
          autoComplete="current-password"
          required
          disabled={submitting}
        />
        <Link className="forgot-link" to="/forgot-password" state={from ? { from } : state}>Quên mật khẩu?</Link>
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
        <button className="button primary" disabled={submitting}>
          {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
      </form>

      {providersQuery.isError && <p role="alert">Chưa tải được đăng nhập mạng xã hội. <button type="button" onClick={()=>void providersQuery.refetch()}>Thử lại</button></p>}
      <SocialActions
        action="Đăng nhập với"
        providers={providers}
        onChoose={handleOAuth}
        disabled={submitting}
      />

      <p className="auth-switch">
        Chưa có tài khoản?{" "}
        <Link to="/register" state={from ? { from } : state}>
          Đăng ký
        </Link>
      </p>
      <Link className="auth-back" to="/">
        ← Về trang chủ
      </Link>
    </section>
  );
}
