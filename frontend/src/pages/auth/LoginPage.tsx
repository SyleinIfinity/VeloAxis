import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import {
  isLocalAccount,
  previewCredentials,
  useLocalAccount,
  type SocialProvider,
} from "../../features/auth/LocalAccount";
import { PasswordField } from "../../features/auth/PasswordField";
import { returnPath } from "../../features/auth/returnPath";
import {
  SocialAccountPicker,
  SocialActions,
} from "../../features/auth/SocialActions";
import { FormField } from "../../shared/ui/FormField";

export function LoginPage() {
  const {
    profile,
    startPasswordPreview,
    getSocialIdentities,
    signInWithSocial,
  } = useLocalAccount();
  const [error, setError] = useState("");
  const { state } = useLocation();
  const from = returnPath(state);
  const loginReason = (state as { reason?: string } | null)?.reason;
  const [provider, setProvider] = useState<SocialProvider>();
  const socialAccounts = provider
    ? getSocialIdentities(provider).filter((identity) => identity.registered)
    : [];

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
    startPasswordPreview();
  }

  function chooseSocialAccount(nextProvider: SocialProvider) {
    const identities = getSocialIdentities(nextProvider).filter(
      (identity) => identity.registered,
    );
    if (identities.length === 1)
      signInWithSocial(nextProvider, identities[0].id);
    else setProvider(nextProvider);
  }

  if (profile) return <Navigate to={from ?? "/account"} replace />;

  return (
    <section className="auth-card" aria-labelledby="login-title">
      <h1 id="login-title">Đăng nhập</h1>
      {loginReason === "expired" && <p className="form-alert" role="status">Phiên quản trị mẫu đã kết thúc. Vui lòng đăng nhập lại để tiếp tục.</p>}
      {loginReason === "required" && <p className="auth-note">Vui lòng đăng nhập để truy cập khu vực quản trị.</p>}
      <p className="auth-note">
        {isLocalAccount ? (
          <>
            Tài khoản mẫu <strong>{previewCredentials.username}</strong> /{" "}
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
        <PasswordField
          label="Mật khẩu"
          name="password"
          autoComplete="current-password"
          required
          disabled={!isLocalAccount}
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

      <SocialActions
        action="Tiếp tục với"
        onChoose={chooseSocialAccount}
        disabled={!isLocalAccount}
      />
      {provider && (
        <SocialAccountPicker
          provider={provider}
          identities={socialAccounts}
          onSelect={(id) => signInWithSocial(provider, id)}
        />
      )}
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
