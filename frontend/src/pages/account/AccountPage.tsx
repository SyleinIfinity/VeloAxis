import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Link, Navigate, useLocation } from "react-router";
import {
  useLocalAccount,
  type LocalProfile,
} from "../../features/auth/LocalAccount";
import { returnPath } from "../../features/auth/returnPath";
import { FormField } from "../../shared/ui/FormField";

const previewVerificationCode = "123456";
const avatarTypes = ["image/jpeg", "image/png", "image/webp"];
const avatarMaxBytes = 2 * 1024 * 1024;

function Avatar({ file, name }: { file: File | null; name: string }) {
  const image = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!file || !image.current) return;
    const url = URL.createObjectURL(file);
    image.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  if (file)
    return <img className="profile-avatar" ref={image} alt="Ảnh đại diện" />;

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

function EmailVerification({ onVerify }: { onVerify: () => void }) {
  const [requested, setRequested] = useState(false);
  const [error, setError] = useState("");

  function verify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      String(new FormData(event.currentTarget).get("code")).trim() !==
      previewVerificationCode
    ) {
      setError("Mã xác minh không đúng.");
      return;
    }
    onVerify();
  }

  return (
    <section
      className="email-verification"
      aria-labelledby="verification-title"
    >
      <h2 id="verification-title">Xác minh email</h2>
      {requested ? (
        <form className="account-form" onSubmit={verify}>
          <p id="verification-hint">
            Mã xác minh mẫu là <strong>{previewVerificationCode}</strong>.
          </p>
          <FormField
            label="Mã xác minh"
            name="code"
            inputMode="numeric"
            maxLength={6}
            autoFocus
            required
            error={error}
            aria-describedby="verification-hint"
            onChange={() => setError("")}
          />
          <button className="button primary">Xác minh email</button>
        </form>
      ) : (
        <button
          type="button"
          className="button subtle"
          onClick={() => setRequested(true)}
        >
          Tạo mã xác minh mẫu
        </button>
      )}
    </section>
  );
}

type ProfileDraft = Omit<LocalProfile, "emailVerified">;

function ProfileForm({ profile }: { profile: LocalProfile }) {
  const { saveProfile } = useLocalAccount();
  const [draft, setDraft] = useState<ProfileDraft>(profile);
  const [formError, setFormError] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [avatarReading, setAvatarReading] = useState(false);
  const [notice, setNotice] = useState("");
  const emailEdited = draft.email.trim() !== profile.email;
  const emailVerified = !emailEdited && profile.emailVerified;
  let emailStatus = "Email chưa được xác minh.";
  if (emailEdited) emailStatus = "Lưu email trước khi xác minh.";
  else if (emailVerified) emailStatus = "Email đã được xác minh.";
  else if (!profile.email)
    emailStatus = "Thêm và lưu địa chỉ email để xác minh.";

  function updateDraft(values: Partial<ProfileDraft>) {
    setDraft((current) => ({ ...current, ...values }));
    setNotice("");
  }

  async function changeAvatar(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setAvatarError("");
    if (!avatarTypes.includes(file.type) || file.size > avatarMaxBytes) {
      setAvatarError("Chọn ảnh JPEG, PNG hoặc WebP tối đa 2 MB.");
      return;
    }

    setAvatarReading(true);
    try {
      const bitmap = await createImageBitmap(file);
      bitmap.close();
      updateDraft({ avatar: file });
    } catch {
      setAvatarError("Không đọc được ảnh này. Vui lòng chọn ảnh khác.");
    } finally {
      setAvatarReading(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (avatarReading) return;

    const fullName = draft.fullName.trim();
    if (!fullName) {
      setFormError("Nhập họ và tên.");
      (
        event.currentTarget.elements.namedItem("fullName") as HTMLInputElement
      ).focus();
      return;
    }

    const email = draft.email.trim();
    const editedProfile = {
      ...draft,
      fullName,
      email,
      phone: draft.phone.trim(),
    };
    saveProfile({
      ...editedProfile,
      emailVerified: profile.emailVerified && profile.email === email,
    });
    setDraft(editedProfile);
    setNotice("Đã lưu thay đổi trong phiên xem trước.");
  }

  return (
    <section
      id="profile"
      className="profile-card"
      aria-labelledby="profile-title"
    >
      <h2 id="profile-title">Thông tin cá nhân</h2>
      <form className="account-form" onSubmit={save}>
        <div className="avatar-editor">
          <Avatar file={draft.avatar} name={profile.fullName} />
          <div>
            <p className="profile-name">{profile.fullName}</p>
            <label className="button subtle avatar-picker">
              Chọn ảnh đại diện
              <input
                className="sr-only"
                name="avatar"
                type="file"
                accept={avatarTypes.join(",")}
                aria-describedby={
                  avatarError ? "avatar-hint avatar-error" : "avatar-hint"
                }
                aria-invalid={avatarError ? true : undefined}
                disabled={avatarReading}
                onChange={(event) => void changeAvatar(event)}
              />
            </label>
            <p id="avatar-hint">JPEG, PNG hoặc WebP, tối đa 2 MB.</p>
            {avatarError && (
              <p className="field-error" role="alert" id="avatar-error">
                {avatarError}
              </p>
            )}
            {draft.avatar && (
              <button
                type="button"
                className="text-button"
                disabled={avatarReading}
                onClick={() => {
                  setAvatarError("");
                  updateDraft({ avatar: null });
                }}
              >
                Xóa ảnh đại diện
              </button>
            )}
          </div>
        </div>

        <FormField
          label="Họ và tên"
          name="fullName"
          autoComplete="name"
          value={draft.fullName}
          error={formError}
          required
          onChange={(event) => {
            setFormError("");
            updateDraft({ fullName: event.target.value });
          }}
        />
        <div className="profile-email">
          <FormField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            value={draft.email}
            aria-describedby="profile-email-status"
            onChange={(event) => updateDraft({ email: event.target.value })}
          />
          <p
            id="profile-email-status"
            className={emailVerified ? "email-status verified" : "email-status"}
            role="status"
          >
            {emailStatus}
          </p>
        </div>
        <FormField
          label="Số điện thoại"
          name="phone"
          type="tel"
          autoComplete="tel"
          value={draft.phone}
          onChange={(event) => updateDraft({ phone: event.target.value })}
        />
        <button
          className="button primary profile-save"
          disabled={avatarReading}
        >
          Lưu thay đổi
        </button>
        {notice && (
          <p className="form-success" role="status">
            {notice}
          </p>
        )}
      </form>

      {!emailEdited && profile.email && !emailVerified && (
        <EmailVerification
          key={profile.email}
          onVerify={() => saveProfile({ ...profile, emailVerified: true })}
        />
      )}
    </section>
  );
}

export function AccountPage() {
  const { profile, signOut } = useLocalAccount();
  const { state } = useLocation();
  const registeredProvider: unknown = state?.registeredProvider;
  const from = returnPath(state);

  useEffect(() => {
    document.title = "Tài khoản | VeloAxis";
  }, []);

  if (!profile) return <Navigate to="/login" replace />;

  return (
    <div className="account-page">
      <div className="container account-content">
        <h1>Tài khoản</h1>
        {(registeredProvider === "Google" ||
          registeredProvider === "Facebook") && (
          <p className="form-success account-registration-notice" role="status">
            Đã tạo tài khoản mẫu bằng {registeredProvider}.
          </p>
        )}
        {from && profile.emailVerified && (
          <p className="checkout-return">
            <Link className="button primary" to={from}>
              Quay lại thanh toán
            </Link>
          </p>
        )}
        <ProfileForm profile={profile} />
        <div className="account-signout">
          <button type="button" className="button subtle" onClick={signOut}>
            Đăng xuất
          </button>
        </div>
      </div>
    </div>
  );
}
