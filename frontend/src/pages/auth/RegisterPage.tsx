import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import {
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

const registerFields = [
  "username",
  "email",
  "password",
  "confirmPassword",
] as const;
type RegisterErrors = Partial<Record<(typeof registerFields)[number], string>>;

function validateRegistration(form: HTMLFormElement): RegisterErrors {
  const data = new FormData(form);
  const inputEmail = form.elements.namedItem("email") as HTMLInputElement;
  const password = String(data.get("password"));
  const errors: RegisterErrors = {};

  if (!String(data.get("username")).trim())
    errors.username = "Nhập tên đăng nhập.";
  if (!inputEmail.validity.valid) errors.email = "Nhập địa chỉ email hợp lệ.";
  if (password.length < 8 || !password.trim())
    errors.password = "Nhập mật khẩu có ít nhất 8 ký tự.";
  if (
    !data.get("confirmPassword") ||
    data.get("confirmPassword") !== password
  ) {
    errors.confirmPassword = "Nhập lại cùng mật khẩu.";
  }
  return errors;
}

export function RegisterPage() {
  const { profile, getSocialIdentities, registerWithSocial } =
    useLocalAccount();
  const [errors, setErrors] = useState<RegisterErrors>({});
  const { state } = useLocation();
  const [submitted, setSubmitted] = useState(false);
  const [validated, setValidated] = useState(false);
  const [provider, setProvider] = useState<SocialProvider>();
  const [registeredProvider, setRegisteredProvider] =
    useState<SocialProvider>();
  const [socialError, setSocialError] = useState<"exists" | "unavailable">();

  useEffect(() => {
    document.title = "Đăng ký | VeloAxis";
  }, []);

  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const nextErrors = validateRegistration(form);
    const firstError = registerFields.find((field) => nextErrors[field]);
    if (firstError)
      (form.elements.namedItem(firstError) as HTMLInputElement).focus();
    setErrors(nextErrors);
    setSubmitted(true);
    setValidated(!firstError);
  }

  function recheckField(event: FormEvent<HTMLFormElement>) {
    setValidated(false);
    const input = event.target;
    if (!submitted || !(input instanceof HTMLInputElement)) return;
    const field = registerFields.find((name) => name === input.name);
    if (!field) return;

    const nextErrors = validateRegistration(event.currentTarget);
    setErrors((current) => ({
      ...current,
      [field]: nextErrors[field],
      ...(field === "password" && {
        confirmPassword: nextErrors.confirmPassword,
      }),
    }));
  }

  function registerSocial(provider: SocialProvider, id: string) {
    const result = registerWithSocial(provider, id);
    if (result === "created") setRegisteredProvider(provider);
    else setSocialError(result);
  }

  if (profile)
    return (
      <Navigate
        to="/account"
        replace
        state={{ registeredProvider, from: returnPath(state) }}
      />
    );

  return (
    <section className="auth-card" aria-labelledby="register-title">
      <h1 id="register-title">Đăng ký</h1>
      <form
        className="account-form"
        noValidate
        onSubmit={register}
        onChange={recheckField}
      >
        <FormField
          label="Tên đăng nhập"
          name="username"
          autoComplete="username"
          error={errors.username}
          required
        />
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={errors.email}
          required
        />
        <PasswordField
          label="Mật khẩu"
          name="password"
          autoComplete="new-password"
          hint="Ít nhất 8 ký tự."
          error={errors.password}
          required
        />
        <PasswordField
          label="Nhập lại mật khẩu"
          name="confirmPassword"
          toggleTarget="mật khẩu nhập lại"
          autoComplete="new-password"
          error={errors.confirmPassword}
          required
        />
        {validated && (
          <p className="form-success" role="status">
            Biểu mẫu hợp lệ. Tạo tài khoản sẽ khả dụng khi kết nối dịch vụ đăng
            ký.
          </p>
        )}
        <button className="button primary">Đăng ký</button>
      </form>
      <SocialActions
        action="Đăng ký bằng"
        onChoose={(nextProvider) => {
          setProvider(nextProvider);
          setSocialError(undefined);
        }}
      />
      {provider && (
        <SocialAccountPicker
          provider={provider}
          identities={getSocialIdentities(provider)}
          onSelect={(id) => registerSocial(provider, id)}
        >
          {socialError === "exists" && (
            <div className="form-alert" role="alert">
              Tài khoản {provider} này đã tồn tại.{" "}
              <Link to="/login" state={state}>Chuyển sang đăng nhập</Link>
            </div>
          )}
          {socialError === "unavailable" && (
            <p className="form-alert" role="alert">
              Không thể đăng ký tài khoản mẫu này.
            </p>
          )}
        </SocialAccountPicker>
      )}
      {socialError !== "exists" && (
        <p className="auth-switch">
          Đã có tài khoản? <Link to="/login" state={state}>Đăng nhập</Link>
        </p>
      )}
    </section>
  );
}
