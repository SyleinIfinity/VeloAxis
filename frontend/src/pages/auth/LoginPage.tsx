import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import {
  isLocalAccount,
  previewCredentials,
  useLocalAccount,
} from "../../features/auth/LocalAccount";
import { returnPath } from "../../features/auth/returnPath";
import { FormField } from "../../shared/ui/FormField";

export function LoginPage() {
  const { profile, startPreview } = useLocalAccount();
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const { state } = useLocation();
  const from = returnPath(state);

  useEffect(() => {
    document.title = "Đăng nhập | VeloAxis";
  }, []);

  function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isLocalAccount) return;

    const data = new FormData(event.currentTarget);
    if (
      String(data.get("username")).trim().toLowerCase() !==
        previewCredentials.username ||
      data.get("password") !== previewCredentials.password
    ) {
      setError("Tên đăng nhập hoặc mật khẩu không đúng.");
      return;
    }
    startPreview("password");
  }

  if (profile) return <Navigate to={from ?? "/account"} replace />;

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <h1 id="login-title">Đăng nhập</h1>
      <p className="auth-note">
        {isLocalAccount ? (
          <>
            Bản xem trước. Dùng tài khoản mẫu{" "}
            <strong>{previewCredentials.username}</strong> /{" "}
            <strong>{previewCredentials.password}</strong>
          </>
        ) : (
          "Dịch vụ đăng nhập chưa được kết nối."
        )}
      </p>

      <form
        className="account-form"
        onSubmit={login}
        onChange={() => setError("")}
      >
        <FormField
          label="Tên đăng nhập"
          name="username"
          autoComplete="username"
          required
          disabled={!isLocalAccount}
        />
        <FormField
          label="Mật khẩu"
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          disabled={!isLocalAccount}
          action={
            <button
              type="button"
              className="text-button"
              onClick={() => setShowPassword(!showPassword)}
              disabled={!isLocalAccount}
            >
              {showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            </button>
          }
        />
        {error && (
          <p className="form-alert" role="alert">
            {error}
          </p>
        )}
        <button className="button primary" disabled={!isLocalAccount}>
          Đăng nhập
        </button>
      </form>

      <p className="auth-divider">Hoặc tiếp tục với</p>
      <div className="social-actions" aria-label="Đăng nhập qua mạng xã hội">
        {(["Google", "Facebook"] as const).map((provider) => (
          <button
            key={provider}
            type="button"
            className="button subtle"
            onClick={() => startPreview(provider)}
            disabled={!isLocalAccount}
          >
            {provider}
          </button>
        ))}
      </div>
      {isLocalAccount && (
        <p className="auth-switch">
          Chưa có tài khoản? <Link to="/register" state={state}>Đăng ký</Link>
        </p>
      )}
      <Link className="auth-back" to="/">
        ← Về trang chủ
      </Link>
    </section>
  );
}
