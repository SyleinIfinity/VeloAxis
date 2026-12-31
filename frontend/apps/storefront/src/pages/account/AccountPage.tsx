import { AvatarEditor } from "../../features/account/AvatarEditor";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Link,
  useLocation,
  useOutletContext,
  useSearchParams,
} from "react-router";
import {
  updateMeAccount,
  fetchMe,
  type DefaultAddress,
  type UserMe,
} from "../../features/auth/api";
import { AccountSecurity } from "../../features/auth/AccountSecurity";
import { AUTH_ME_QUERY_KEY, useAuth } from "../../features/auth/AuthContext";
import { returnPath } from "../../features/auth/returnPath";
import { ApiError } from "@veloaxis/api-client";
import { FormField } from "@veloaxis/ui/FormField";

function ProfileAvatar({
  avatarUrl,
  name,
}: {
  avatarUrl: string | null;
  name: string;
}) {
  if (avatarUrl) {
    return (
      <img
        className="profile-avatar"
        src={avatarUrl}
        alt={`Ảnh đại diện của ${name}`}
      />
    );
  }

  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    words.length > 1
      ? `${words[0][0]}${words[words.length - 1][0]}`
      : (words[0]?.[0] ?? "?");

  return (
    <span className="profile-avatar" aria-hidden="true">
      {initials.toLocaleUpperCase("vi-VN")}
    </span>
  );
}

function formatDefaultAddress(address: DefaultAddress): string {
  return [address.address_line, address.ward_name, address.province_name]
    .filter(Boolean)
    .join(", ");
}

function ProfileForm({ user }: { user: UserMe }) {
  const { setUser, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user.full_name ?? "");
  const [phone, setPhone] = useState(user.phone);
  const [editing, toggle] = useState(false);
  const edit = useRef<HTMLButtonElement>(null);
  const [phoneError, invalid] = useState("");
  function finish() {
    toggle(false);
    setServerError("");
    invalid("");
    setFullNameError("");
    requestAnimationFrame(() => edit.current?.focus());
  }
  async function addEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (user.email || saving) return;
    setSaving(true);
    setEmailError("");
    try {
      setUser(
        await updateMeAccount({
          email: String(new FormData(event.currentTarget).get("email")).trim(),
        }),
      );
    } catch (err) {
      if (
        err instanceof ApiError &&
        err.status === 409 &&
        err.code === "EMAIL_READ_ONLY"
      ) {
        // Another tab may have added the first email. Keep unsaved name/phone edits.
        await refreshUser();
        setNotice(
          "Email đã được bổ sung trước đó. Thông tin tài khoản đã được tải lại.",
        );
        return;
      }
      setEmailError(
        err instanceof Error ? err.message : "Chưa lưu được email.",
      );
    } finally {
      setSaving(false);
    }
  }
  const [fullNameError, setFullNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [serverError, setServerError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !editing) return;

    const trimmedName = fullName.trim();
    if ((trimmedName || user.full_name) && trimmedName.length < 2) {
      setFullNameError("Họ và tên phải có ít nhất 2 ký tự.");
      (
        event.currentTarget.elements.namedItem("full_name") as HTMLInputElement
      ).focus();
      return;
    }

    const compact = phone.trim().replace(/[ .-]/g, "").replace(/^\+84/, "0");
    const form = event.currentTarget;
    if (
      compact &&
      !/^0(?:(?:3[2-9]|5[25689]|7[06-9]|8[1-9]|9[0-46-9])\d{7}|2\d{9})$/.test(
        compact,
      )
    ) {
      invalid("Số điện thoại Việt Nam không hợp lệ.");
      form.querySelector<HTMLInputElement>("[name=phone]")?.focus();
      return;
    }
    const changes = {
      ...(trimmedName !== (user.full_name ?? "")
        ? { full_name: trimmedName }
        : {}),
      ...(phone.trim() !== user.phone ? { phone: phone.trim() } : {}),
    };
    if (!Object.keys(changes).length) {
      finish();
      return;
    }
    setSaving(true);
    setFullNameError("");
    setEmailError("");
    setServerError("");
    setNotice("");

    try {
      const updated = await updateMeAccount(changes);
      setUser(updated);
      finish();
      setNotice("Đã lưu thay đổi thông tin tài khoản.");
    } catch (err) {
      if (err instanceof ApiError && err.status === 422) {
        const field = JSON.stringify(err.details ?? err.message).match(
          /phone|điện thoại/i,
        )
          ? "phone"
          : "full_name";
        (field === "phone" ? invalid : setFullNameError)(err.message);
        requestAnimationFrame(() =>
          form.querySelector<HTMLInputElement>("[name=" + field + "]")?.focus(),
        );
        return;
      }
      setServerError(
        err instanceof ApiError
          ? err.message
          : "Không thể lưu thay đổi. Vui lòng thử lại.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      id="profile"
      className="profile-card"
      aria-labelledby="profile-heading"
    >
      <div className="profile-summary-head">
        <AvatarEditor>
          <ProfileAvatar
            avatarUrl={user.avatar_url}
            name={user.full_name || user.username}
          />
        </AvatarEditor>
        <div>
          <p className="profile-summary-name">
            {user.full_name || user.username}
          </p>
          <p className="profile-summary-meta">
            <span>{user.email ?? "Chưa có email"}</span>
            <span aria-hidden="true">·</span>
            {user.email_verified ? (
              <span className="profile-verified-badge">
                Đã xác minh
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path d="m8.5 12.5 2.5 2.5 4.8-5.5" />
                </svg>
              </span>
            ) : (
              <span className="profile-unverified-badge">Chưa xác minh</span>
            )}
          </p>
        </div>
      </div>

      {!editing && (
        <button
          type="button"
          className="button subtle"
          ref={edit}
          onClick={() => {
            setFullName(user.full_name ?? "");
            setPhone(user.phone);
            setNotice("");
            toggle(true);
            requestAnimationFrame(() =>
              document
                .querySelector<HTMLInputElement>("#profile [name=full_name]")
                ?.focus(),
            );
          }}
        >
          ✎ Chỉnh sửa
        </button>
      )}
      <form
        className="account-form"
        noValidate
        onSubmit={(event) => void handleSave(event)}
      >
        <div className="profile-fields-row">
          <FormField
            label="Họ và tên"
            name="full_name"
            autoComplete="name"
            readOnly={!editing}
            value={editing ? fullName : (user.full_name ?? "")}
            error={fullNameError}
            required={Boolean(user.full_name)}
            disabled={saving}
            onChange={(event) => {
              setFullNameError("");
              setNotice("");
              setFullName(event.target.value);
            }}
          />
          <FormField
            label="Số điện thoại"
            name="phone"
            type="tel"
            autoComplete="tel"
            readOnly={!editing}
            error={phoneError}
            value={editing ? phone : user.phone}
            disabled={saving}
            onChange={(event) => {
              setNotice("");
              invalid("");
              setPhone(event.target.value);
            }}
          />
        </div>

        <div className="profile-default-address">
          <div className="profile-default-address-main">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s7-5.7 7-11a7 7 0 1 0-14 0c0 5.3 7 11 7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
            <span className="profile-default-address-label">
              Địa chỉ mặc định
            </span>
            <span className="profile-default-address-value">
              {user.default_address
                ? formatDefaultAddress(user.default_address)
                : "Chưa thêm"}
            </span>
          </div>
          <Link
            className="profile-default-address-action"
            to="/account/address"
          >
            {user.default_address ? "Thay đổi" : "+ Thêm"}
          </Link>
        </div>

        {serverError && (
          <p className="form-alert" role="alert">
            {serverError}
          </p>
        )}
        {notice && (
          <p className="form-success" role="status">
            {notice}
          </p>
        )}

        {editing && (
          <>
            <button
              className="button subtle"
              type="button"
              disabled={saving}
              onClick={finish}
            >
              Hủy
            </button>
            <button className="button primary profile-save" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu thay đổi"}
            </button>
          </>
        )}
      </form>
      {!user.email && (
        <form className="account-form" onSubmit={addEmail}>
          <FormField
            label="Email"
            name="email"
            type="email"
            required
            error={emailError}
          />
          <button className="button primary" disabled={saving}>
            Bổ sung email
          </button>
        </form>
      )}
    </section>
  );
}

export function AccountPage() {
  const user = useOutletContext<UserMe>();
  // Login's initial UserMe does not hydrate addresses; refresh the shared /me cache.
  useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: fetchMe,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
  });
  const { state } = useLocation();
  const [searchParams] = useSearchParams();
  const from = returnPath(state, searchParams);
  const registeredProvider = searchParams.get("registered_provider");

  useEffect(() => {
    document.title = "Thông tin tài khoản | VeloAxis";
  }, []);

  return (
    <>
      <h1 id="profile-heading" className="account-heading">
        Thông tin tài khoản
      </h1>
      {(registeredProvider === "google" ||
        registeredProvider === "facebook") && (
        <p className="form-success account-registration-notice" role="status">
          Đã tạo tài khoản bằng{" "}
          {registeredProvider === "google" ? "Google" : "Facebook"}.
        </p>
      )}
      {from?.startsWith("/checkout") && user.email_verified && (
        <p className="checkout-return">
          <Link className="button primary" to={from}>
            Quay lại thanh toán
          </Link>
        </p>
      )}
      <ProfileForm key={user.id} user={user} />
      <AccountSecurity
        key={`security-${user.id}-${user.email ?? ""}`}
        user={user}
      />
    </>
  );
}
