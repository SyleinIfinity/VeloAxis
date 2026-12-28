import { useQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router";
import { ApiError } from "@veloaxis/api-client";
import { FormField } from "@veloaxis/ui/FormField";
import {
  buildOAuthUrl,
  changePassword,
  fetchAuthProviders,
  unlinkProvider,
  verifyEmail,
  type OAuthProvider,
  type UserMe,
} from "./api";
import { useAuth } from "./AuthContext";
import { NewPasswordFields } from "@veloaxis/ui/NewPasswordFields";
import { OtpField } from "./OtpField";
import { PasswordField } from "@veloaxis/ui/PasswordField";

const providers = ["google", "facebook"] as const;
const names = { google: "Google", facebook: "Facebook" };

function SocialLinks({ user }: { user: UserMe }) {
  const { setUser } = useAuth();
  const [params] = useSearchParams();
  const [confirm, setConfirm] = useState<OAuthProvider>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(
    params.has("oauth_error")
      ? "Liên kết chưa hoàn tất. Bạn có thể thử lại."
      : "",
  );
  const linked = user.linked_providers ?? [];
  const added = linked.find((provider) => params.get("linked") === provider);
  const [notice, setNotice] = useState(
    added ? `Đã liên kết ${names[added]}.` : "",
  );
  const available = useQuery({
    queryKey: ["auth", "providers"],
    queryFn: fetchAuthProviders,
    staleTime: 60000,
  });
  const lastMethod = !user.has_password && linked.length === 1;

  async function remove(provider: OAuthProvider) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      setUser(await unlinkProvider(provider));
      setNotice(`Đã hủy liên kết ${names[provider]}.`);
      setConfirm(undefined);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Không thể hủy liên kết. Vui lòng thử lại.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="security-card"
      aria-labelledby="social-title"
    >
      <h2 id="social-title">Liên kết đăng nhập</h2>
      {providers.map((provider) => {
        const active = linked.includes(provider);
        const enabled = available.data?.[provider];
        const label = names[provider];
        return (
          <div key={provider} className="security-row">
            <div>
              <strong>{label}</strong>
              <p className="field-hint">
                {active
                  ? "Đã liên kết"
                  : available.isPending
                    ? "Đang kiểm tra…"
                    : enabled
                      ? "Chưa liên kết"
                      : "Tạm thời chưa khả dụng"}
              </p>
            </div>
            {active ? (
              <button
                type="button"
                className="button subtle"
                disabled={busy || lastMethod}
                aria-label={`Hủy liên kết ${label}`}
                onClick={() => setConfirm(provider)}
              >
                Hủy liên kết
              </button>
            ) : (
              <button
                type="button"
                className="button subtle"
                disabled={busy || !enabled}
                aria-label={`Liên kết ${label}`}
                onClick={() =>
                  window.location.assign(buildOAuthUrl(provider, "link"))
                }
              >
                Liên kết
              </button>
            )}
          </div>
        );
      })}
      {lastMethod && (
        <p className="field-hint">
          Hãy đặt mật khẩu hoặc liên kết thêm tài khoản trước khi gỡ phương thức
          đăng nhập cuối cùng.
        </p>
      )}
      {confirm && (
        <div className="security-confirm">
          <p>Bạn muốn ngừng đăng nhập bằng {names[confirm]}?</p>
          <button
            type="button"
            className="button subtle"
            disabled={busy}
            onClick={() => setConfirm(undefined)}
          >
            Giữ lại
          </button>
          <button
            type="button"
            className="button primary"
            disabled={busy || lastMethod}
            onClick={() => void remove(confirm)}
          >
            Xác nhận hủy
          </button>
        </div>
      )}
      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="form-success" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}

function PasswordSettings({ user }: { user: UserMe }) {
  const { setUser } = useAuth();
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const action = user.has_password ? "Đổi mật khẩu" : "Thiết lập mật khẩu";
  const verify = !user.email_verified;
  const label = verify ? "Xác minh email" : action;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const data = new FormData(event.currentTarget);
    const value = (name: string) => String(data.get(name) ?? "");
    const otp_code = value("otp_code");
    const new_password = value("new_password");
    const confirm_password = value("confirm_password");
    setNotice("");
    if (
      !verify &&
      (!new_password.trim() || new_password !== confirm_password)
    ) {
      setError("Mật khẩu mới không hợp lệ hoặc nhập lại không khớp.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const updated = verify
        ? await verifyEmail(otp_code)
        : await changePassword({
            otp_code,
            new_password,
            confirm_password,
            current_password: user.has_password
              ? value("current_password")
              : undefined,
            new_username: user.has_password
              ? undefined
              : value("new_username").trim() || undefined,
          });
      setUser(updated);
      setExpanded(false);
      setNotice(
        verify
          ? "Đã xác minh email. Bạn có thể tiếp tục đặt mật khẩu."
          : `Đã lưu mật khẩu cho ${updated.username}. Các phiên khác đã đăng xuất.`,
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Chưa lưu được thay đổi. Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      className="security-card"
      aria-labelledby="password-title"
    >
      <div className="security-row">
        <div>
          <h2 id="password-title">Mật khẩu</h2>
          <p className="field-hint">
            {user.email
              ? verify
                ? "Xác minh email để tiếp tục."
                : `Tên đăng nhập · ${user.username}`
              : "Thêm email vào hồ sơ để đặt mật khẩu."}
          </p>
        </div>
        {user.email && (
          <button
            type="button"
            className="button subtle"
            disabled={saving}
            aria-expanded={expanded}
            onClick={() => {
              setError("");
              setNotice("");
              setExpanded(!expanded);
            }}
          >
            {expanded ? "Đóng" : label}
          </button>
        )}
      </div>
      {notice && (
        <p className="form-success" role="status">
          {notice}
        </p>
      )}
      {expanded && user.email && (
        <form
          className="account-form"
          onSubmit={(event) => void save(event)}
          onChange={() => setError("")}
        >
          <p className="field-hint">
            Mã xác nhận sẽ được gửi tới <strong>{user.email}</strong>.
          </p>
          {!verify &&
            (user.has_password ? (
              <PasswordField
                label="Mật khẩu hiện tại"
                name="current_password"
                toggleTarget="mật khẩu hiện tại"
                autoComplete="current-password"
                required
                disabled={saving}
              />
            ) : (
              <FormField
                label="Tên đăng nhập mới (tùy chọn)"
                name="new_username"
                autoComplete="username"
                placeholder={user.username}
                minLength={3}
                maxLength={50}
                disabled={saving}
                hint="Để trống nếu muốn giữ tên đăng nhập hiện tại."
              />
            ))}
          {!verify && <NewPasswordFields disabled={saving} />}
          <OtpField
            email={user.email}
            purpose={verify ? "verify" : "password"}
            disabled={saving}
          />
          {error && (
            <p className="form-alert" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button primary" disabled={saving}>
            {saving ? "Đang lưu…" : label}
          </button>
        </form>
      )}
    </section>
  );
}

export function AccountSecurity({ user }: { user: UserMe }) {
  return (
    <>
      <SocialLinks user={user} />
      <PasswordSettings user={user} />
    </>
  );
}
