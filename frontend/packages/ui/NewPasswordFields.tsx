import { PasswordField } from "./PasswordField";

export function NewPasswordFields({
  disabled,
  register = false,
  error,
  confirmError,
}: {
  disabled: boolean;
  register?: boolean;
  error?: string;
  confirmError?: string;
}) {
  return (
    <>
      <PasswordField
        label={register ? "Mật khẩu" : "Mật khẩu mới"}
        name={register ? "password" : "new_password"}
        toggleTarget={register ? "mật khẩu" : "mật khẩu mới"}
        autoComplete="new-password"
        placeholder="Ít nhất 8 ký tự"
        minLength={8}
        maxLength={128}
        error={error}
        required
        disabled={disabled}
      />
      <PasswordField
        label="Nhập lại mật khẩu"
        name="confirm_password"
        toggleTarget="mật khẩu nhập lại"
        autoComplete="new-password"
        maxLength={128}
        error={confirmError}
        required
        disabled={disabled}
      />
    </>
  );
}
