import { useId, type ComponentProps, type ReactNode } from "react";

interface FormFieldProps extends Omit<ComponentProps<"input">, "id"> {
  label: string;
  error?: string;
  action?: ReactNode;
}

export function FormField({ label, error, action, ...input }: FormFieldProps) {
  const id = useId();

  return (
    <div className="form-field">
      <label htmlFor={id}>{label}</label>
      <div className={action ? "field-with-action" : undefined}>
        <input
          {...input}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : input["aria-describedby"]}
        />
        {action}
      </div>
      {error && (
        <p className="field-error" role="alert" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}
