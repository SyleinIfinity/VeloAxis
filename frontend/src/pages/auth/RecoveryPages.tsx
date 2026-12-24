import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { forgotPassword, resetPassword } from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import { NewPasswordFields } from "../../features/auth/NewPasswordFields";
import { ApiError } from "../../shared/api/client";
import { FormField } from "../../shared/ui/FormField";

export function ForgotPasswordPage() {
  const { state } = useLocation();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Quên mật khẩu | VeloAxis";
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
      setMessage((await forgotPassword(email)).message);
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
    <section className="auth-card" aria-labelledby="forgot-title">
      <h1 id="forgot-title">Quên mật khẩu</h1>
      {message ? (
        <p role="status" className="form-success">
          {message}
        </p>
      ) : (
        <form className="account-form" onSubmit={(event) => void submit(event)}>
          <p className="auth-note">
            Nhập email của tài khoản để nhận liên kết đặt lại mật khẩu.
          </p>
          <FormField
            label="Email"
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
            {busy ? "Đang gửi…" : "Gửi liên kết"}
          </button>
        </form>
      )}
      <Link className="auth-back" to="/login" state={state}>
        ← Quay lại đăng nhập
      </Link>
    </section>
  );
}

export function ResetPasswordPage() {
  const [params, setParams] = useSearchParams();
  const [token] = useState(() => params.get("token"));
  const { refreshUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "Đặt lại mật khẩu | VeloAxis";
    // Keep the proof in this form only, never in history or local storage.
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
      const result = await resetPassword({
        token,
        new_password,
        confirm_password,
      });
      await refreshUser();
      setMessage(result.message);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không thể đặt lại mật khẩu. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="reset-title">
      <h1 id="reset-title">Đặt lại mật khẩu</h1>
      {message ? (
        <p role="status" className="form-success">
          {message}
        </p>
      ) : !token ? (
        <p role="alert" className="form-alert">
          Thiếu mã khôi phục. Hãy mở lại liên kết trong email.
        </p>
      ) : (
        <form
          className="account-form"
          onSubmit={(event) => void submit(event)}
          onChange={() => setError("")}
        >
          <p className="auth-note">
            Sau khi lưu mật khẩu mới, bạn sẽ cần đăng nhập lại trên mọi thiết
            bị.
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
      {!message && (
        <p className="auth-switch">
          <Link to="/forgot-password">Yêu cầu liên kết mới</Link>
        </p>
      )}
      <Link className="auth-back" to="/login">
        ← Quay lại đăng nhập
      </Link>
    </section>
  );
}
