import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { useLocalAccount } from "../../features/auth/LocalAccount";
import { FormField } from "../../shared/ui/FormField";

type RegisterField = "username" | "email" | "password" | "confirmPassword";

export function RegisterPage() {
  const { profile } = useLocalAccount();
  const { state } = useLocation();
  const [errors, setErrors] = useState<Partial<Record<RegisterField, string>>>(
    {},
  );
  const [validated, setValidated] = useState(false);

  useEffect(() => {
    document.title = "Đăng ký | VeloAxis";
  }, []);

  function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const inputEmail = form.elements.namedItem("email") as HTMLInputElement;
    const password = String(data.get("password"));
    const nextErrors: typeof errors = {};

    if (!String(data.get("username")).trim())
      nextErrors.username = "Nhập tên đăng nhập.";
    if (!inputEmail.validity.valid)
      nextErrors.email = "Nhập địa chỉ email hợp lệ.";
    if (password.length < 8 || !password.trim())
      nextErrors.password = "Nhập mật khẩu có ít nhất 8 ký tự.";
    if (
      !data.get("confirmPassword") ||
      data.get("confirmPassword") !== password
    ) {
      nextErrors.confirmPassword = "Nhập lại cùng mật khẩu.";
    }

    const firstError = Object.keys(nextErrors)[0];
    if (firstError)
      (form.elements.namedItem(firstError) as HTMLInputElement).focus();
    setErrors(nextErrors);
    setValidated(!firstError);
  }

  if (profile) return <Navigate to="/account" replace />;

  return (
    <section className="auth-card" aria-labelledby="register-title">
      <h1 id="register-title">Đăng ký</h1>
      <p className="auth-note">
        Bản xem trước. Hãy dùng thông tin mẫu để thử biểu mẫu.
      </p>
      <form
        className="account-form"
        noValidate
        onSubmit={register}
        onChange={() => setValidated(false)}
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
        <FormField
          label="Mật khẩu"
          name="password"
          type="password"
          autoComplete="new-password"
          error={errors.password}
          required
        />
        <FormField
          label="Nhập lại mật khẩu"
          name="confirmPassword"
          type="password"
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
        Đã có tài khoản? <Link to="/login" state={state}>Đăng nhập</Link>
      </p>
    </section>
  );
}
