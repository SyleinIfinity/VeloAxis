import { AuthCard } from "../../features/auth/AuthCard";
import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router";
import {
  forgotInternalPassword,
  loginInternal,
  resetInternalPassword,
} from "../../features/auth/api";
import { useInternalAuth } from "../../features/auth/InternalAuthContext";
import { NewPasswordFields } from "@veloaxis/ui/NewPasswordFields";
import { PasswordField } from "@veloaxis/ui/PasswordField";
import { returnPath } from "../../features/auth/returnPath";
import { ApiError } from "@veloaxis/api-client";
import { FormField } from "@veloaxis/ui/FormField";

export function InternalLoginPage() {
  const { internalUser, setInternalUser, isLoading } = useInternalAuth();
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const from = returnPath(state, searchParams);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    document.title = "Đăng nhập nội bộ (Staff / Admin) | VeloAxis";
  }, []);

  if (isLoading) return <p role="status">Đang kiểm tra phiên…</p>;
  if (internalUser) {
    const defaultDest = internalUser.role === "ADMIN" ? "/admin" : "/staff";
    const allowedFrom = internalUser.role === "ADMIN" || from === "/staff"
      ? from ?? defaultDest
      : defaultDest;
    return <Navigate to={allowedFrom} replace />;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const data = new FormData(event.currentTarget);
    const username = String(data.get("username") ?? "").trim();
    const password = String(data.get("password") ?? "");
    if (!username || !password) {
      setError("Nhập tên đăng nhập và mật khẩu nội bộ.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const loggedIn = await loginInternal({ username, password });
      setInternalUser(loggedIn);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Tên đăng nhập nội bộ hoặc mật khẩu không đúng.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard title="Đăng nhập nội bộ">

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
        <Link className="forgot-link" to="/forgot-password">
          Quên mật khẩu?
        </Link>
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
        <button className="button primary" disabled={submitting}>
          {submitting ? "Đang xác thực..." : "Đăng nhập nội bộ"}
        </button>
      </form>

    </AuthCard>
  );
}

export function InternalForgotPasswordPage() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [previewToken, setPreviewToken] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Quên mật khẩu nội bộ | VeloAxis";
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const email = String(
      new FormData(event.currentTarget).get("email") ?? "",
    ).trim();
    setBusy(true);
    setError("");
    try {
      const res = await forgotInternalPassword(email);
      setMessage(res.message);
      setPreviewToken(res.reset_token_preview ?? null);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không gửi được yêu cầu. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Quên mật khẩu nội bộ">
      {message ? (
        <div role="status" className="form-success">
          <p style={{ margin: 0 }}>{message}</p>
          {previewToken && (
            <p style={{ marginTop: "8px", fontSize: "0.85rem" }}>
              Liên kết thử nghiệm cục bộ:{" "}
              <Link to={`/reset-password?token=${previewToken}`}>
                Đặt lại mật khẩu ngay →
              </Link>
            </p>
          )}
        </div>
      ) : (
        <form className="account-form" onSubmit={(event) => void submit(event)}>
          <p className="auth-note">
            Áp dụng cho tài khoản Staff / Admin đã kích hoạt (ACTIVE). Tài khoản
            chờ kích hoạt (INVITED) cần sử dụng liên kết mời trong email.
          </p>
          <FormField
            label="Email nội bộ"
            type="email"
            name="email"
            autoComplete="email"
            maxLength={255}
            required
            disabled={busy}
          />
          {error && (
            <p role="alert" className="form-alert">
              {error}
            </p>
          )}
          <button className="button primary" disabled={busy}>
            {busy ? "Đang gửi…" : "Gửi liên kết đặt lại"}
          </button>
        </form>
      )}
      <Link className="auth-back" to="/login">
        ← Quay lại đăng nhập nội bộ
      </Link>
    </AuthCard>
  );
}

export function InternalResetPasswordPage() {
  const [params, setParams] = useSearchParams();
  const [token] = useState(() => params.get("token"));
  const { refreshInternalUser } = useInternalAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Đặt lại mật khẩu nội bộ | VeloAxis";
    if (params.has("token")) setParams({}, { replace: true });
  }, [params, setParams]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || busy) return;
    const data = new FormData(event.currentTarget);
    const new_password = String(data.get("new_password") ?? "");
    const confirm_password = String(data.get("confirm_password") ?? "");
    if (!new_password.trim() || new_password !== confirm_password) {
      setError("Mật khẩu mới không hợp lệ hoặc nhập lại không khớp.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await resetInternalPassword({
        token,
        new_password,
        confirm_password,
      });
      await refreshInternalUser();
      setMessage(result.message);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không thể đặt lại mật khẩu nội bộ.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Đặt lại mật khẩu nội bộ">
      {message ? (
        <p role="status" className="form-success">
          {message}
        </p>
      ) : !token ? (
        <p role="alert" className="form-alert">
          Thiếu mã khôi phục. Hãy mở lại liên kết trong email nội bộ.
        </p>
      ) : (
        <form
          className="account-form"
          onSubmit={(event) => void submit(event)}
          onChange={() => setError("")}
        >
          <p className="auth-note">
            Sau khi đặt lại mật khẩu, toàn bộ phiên nội bộ cũ sẽ bị thu hồi.
          </p>
          <NewPasswordFields disabled={busy} />
          {error && (
            <p role="alert" className="form-alert">
              {error}
            </p>
          )}
          <button className="button primary" disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu mật khẩu mới"}
          </button>
        </form>
      )}
      <Link className="auth-back" to="/login">
        ← Quay lại đăng nhập nội bộ
      </Link>
    </AuthCard>
  );
}
