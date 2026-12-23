import { useState, type ComponentProps } from "react";
import { FormField } from "../../shared/ui/FormField";

type PasswordFieldProps = Omit<
  ComponentProps<typeof FormField>,
  "type" | "action"
> & {
  toggleTarget?: string;
};

export function PasswordField({
  toggleTarget = "mật khẩu",
  ...input
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  return (
    <FormField
      {...input}
      type={visible ? "text" : "password"}
      action={
        <button
          className="password-toggle"
          type="button"
          aria-label={`${visible ? "Ẩn" : "Hiện"} ${toggleTarget}`}
          onClick={() => setVisible(!visible)}
          disabled={input.disabled}
        >
          <span
            className={`eye-icon${visible ? " crossed" : ""}`}
            aria-hidden="true"
          />
        </button>
      }
    />
  );
}
