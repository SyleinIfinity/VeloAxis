import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import {
  buildOAuthUrl,
  fetchAuthProviders,
  registerAccount,
  type OAuthProvider,
} from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import { PasswordField } from "../../features/auth/PasswordField";
import { returnPath } from "../../features/auth/returnPath";
import { SocialActions } from "../../features/auth/SocialActions";
import { ApiError } from "../../shared/api/client";
import { FormField } from "../../shared/ui/FormField";

const registerFields = ["full_name", "username", "email", "password"] as const;
type RegisterField = (typeof registerFields)[number];
type RegisterErrors = Partial<Record<RegisterField, string>>;

const usernamePattern = /^[a-z0-9._-]+$/;

function validateRegistration(form: HTMLFormElement): RegisterErrors {
  const data = new FormData(form);
  const inputEmail = form.elements.namedItem("email") as HTMLInputElement;
  const fullName = String(data.get("full_name") ?? "").trim();
  const username = String(data.get("username") ?? "").trim().toLowerCase();
  const email = String(data.get("email") ?? "").trim();
  const password = String(data.get("password") ?? "");
  const errors: RegisterErrors = {};

  if (fullName.length < 2) {
    errors.full_name = "Họ và tên phải có ít nhất 2 ký tự.";
  }
  if (
    username.length < 3 ||
    username.length > 50 ||
    !usernamePattern.test(username)
  ) {
    errors.username =
      "Tên đăng nhập từ 3–50 ký tự (chữ thường, số, dấu chấm, gạch dưới, gạch nối).";
  }
  if (!email || !inputEmail.validity.valid) {
    errors.email = "Nhập địa chỉ email hợp lệ.";
  }
  if (password.length < 8 || !password.trim()) {
    errors.password = "Mật khẩu phải có ít nhất 8 ký tự.";
  }
  return errors;
}

function oauthRegisterError(code: string | null, provider: string | null): string {
  const label =
    provider === "google"
      ? "Google"
      : provider === "facebook"
        ? "Facebook"
        : "mạng xã hội";
  switch (code) {
    case "identity_exists":
      return `Tài khoản ${label} này đã được đăng ký.`;
    case "email_exists":
      return `Email từ ${label} đã được dùng cho tài khoản khác. Vui lòng đăng nhập bằng tài khoản hiện có.`;
    case "cancelled":
      return `Bạn đã hủy đăng ký bằng ${label}.`;
    case "provider_error":
    case "failed":
      return `Không thể hoàn tất đăng ký bằng ${label}. Vui lòng thử lại.`;
    default:
      return "";
  }
}

export function RegisterPage() {
  const { user, setUser } = useAuth();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const from = returnPath(state, searchParams);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [serverError, setServerError] = useState(() =>
    oauthRegisterError(
      searchParams.get("oauth_error"),
      searchParams.get("provider"),
    ),
  );

  const providersQuery = useQuery({
    queryKey: ["auth", "providers"],
    queryFn: fetchAuthProviders,
    staleTime: 60_000,
  });

  useEffect(() => {
    document.title = "Đăng ký | VeloAxis";
  }, []);

  useEffect(() => {
    const nextMessage = oauthRegisterError(
      searchParams.get("oauth_error"),
      searchParams.get("provider"),
    );
    if (nextMessage) setServerError(nextMessage);
  }, [searchParams]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = event.currentTarget;
    const nextErrors = validateRegistration(form);
    const firstError = registerFields.find((field) => nextErrors[field]);
    setErrors(nextErrors);
    setSubmitted(true);
    setServerError("");

    if (firstError) {
      (form.elements.namedItem(firstError) as HTMLInputElement).focus();
      return;
    }

    const data = new FormData(form);
    setSubmitting(true);
    try {
      const created = await registerAccount({
        full_name: String(data.get("full_name") ?? "").trim(),
        username: String(data.get("username") ?? "").trim().toLowerCase(),
        email: String(data.get("email") ?? "").trim().toLowerCase(),
        password: String(data.get("password") ?? ""),
      });
      setUser(created);
    } catch (err) {
      setServerError(
        err instanceof ApiError
          ? err.message
          : "Không thể tạo tài khoản. Vui lòng thử lại.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function recheckField(event: FormEvent<HTMLFormElement>) {
    setServerError("");
    const input = event.target;
    if (!submitted || !(input instanceof HTMLInputElement)) return;
    const field = registerFields.find((name) => name === input.name);
    if (!field) return;

    const nextErrors = validateRegistration(event.currentTarget);
    setErrors((current) => ({ ...current, [field]: nextErrors[field] }));
  }

  function handleOAuth(provider: OAuthProvider) {
    window.location.assign(buildOAuthUrl(provider, "register", from));
  }

  if (user) return <Navigate to={from ?? "/account"} replace />;

  const providers = providersQuery.data ?? { google: false, facebook: false };
  const oauthCode = searchParams.get("oauth_error");

  return (
    <section className="auth-card" aria-labelledby="register-title">
      <h1 id="register-title">Đăng ký</h1>
      <form
        className="account-form"
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
        onChange={recheckField}
      >
        <FormField
          label="Họ và tên"
          name="full_name"
          autoComplete="name"
          error={errors.full_name}
          required
          disabled={submitting}
        />
        <FormField
          label="Tên đăng nhập"
          name="username"
          autoComplete="username"
          error={errors.username}
          required
          disabled={submitting}
        />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={errors.email}
          required
          disabled={submitting}
        />
        <PasswordField
          label="Mật khẩu"
          name="password"
          autoComplete="new-password"
          placeholder="Ít nhất 8 ký tự"
          error={errors.password}
          required
          disabled={submitting}
        />
        {serverError && (
          <div className="form-alert" role="alert">
            {serverError}{" "}
            {(oauthCode === "identity_exists" ||
              oauthCode === "email_exists") && (
              <Link to="/login" state={from ? { from } : state}>
                Chuyển sang đăng nhập
              </Link>
            )}
          </div>
        )}
        <button className="button primary" disabled={submitting}>
          {submitting ? "Đang tạo tài khoản..." : "Đăng ký"}
        </button>
      </form>

      <SocialActions
        action="Đăng ký bằng"
        providers={providers}
        onChoose={handleOAuth}
        disabled={submitting}
      />

      <p className="auth-switch">
        Đã có tài khoản?{" "}
        <Link to="/login" state={from ? { from } : state}>
          Đăng nhập
        </Link>
      </p>
      <Link className="auth-back" to="/">
        ← Về trang chủ
      </Link>
    </section>
  );
}
