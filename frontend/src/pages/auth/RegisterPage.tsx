import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate } from "react-router";
import { useLocalAccount } from "../../features/auth/LocalAccount";
import { PasswordField } from "../../features/auth/PasswordField";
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
  const { profile } = useLocalAccount();
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [submitted, setSubmitted] = useState(false);
  const [validated, setValidated] = useState(false);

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

  if (profile) return <Navigate to="/account" replace />;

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
      <p className="auth-switch">
        Đã có tài khoản? <Link to="/login">Đăng nhập</Link>
      </p>
    </section>
  );
}
