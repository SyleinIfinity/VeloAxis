import { useEffect, useId, useRef, type ReactNode } from "react";
import { socialProviders, type SocialProvider } from "./LocalAccount";

export function SocialActions({
  action,
  onChoose,
  disabled,
}: {
  action: "Đăng ký bằng" | "Tiếp tục với";
  onChoose: (provider: SocialProvider) => void;
  disabled?: boolean;
}) {
  return (
    <>
      <p className="auth-divider">Hoặc</p>
      <div className="social-actions">
        {socialProviders.map((provider) => (
          <button
            key={provider}
            type="button"
            className="button provider-button"
            onClick={() => onChoose(provider)}
            disabled={disabled}
          >
            <img
              src={`/storefront/sign-in/${provider.toLowerCase()}.png`}
              alt=""
              width={18}
              height={18}
            />
            {action} {provider}
          </button>
        ))}
      </div>
    </>
  );
}

export function SocialAccountPicker({
  provider,
  identities,
  onSelect,
  children,
}: {
  provider: SocialProvider;
  identities: { id: string; fullName: string; registered: boolean }[];
  onSelect: (id: string) => void;
  children?: ReactNode;
}) {
  const titleId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [provider]);

  return (
    <section className="social-account-picker" aria-labelledby={titleId}>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        Chọn tài khoản {provider} mẫu
      </h2>
      {identities.map(({ id, fullName, registered }) => (
        <button
          key={id}
          type="button"
          className="button subtle social-account-option"
          onClick={() => onSelect(id)}
        >
          <span>{fullName}</span>
          <small>{registered ? "Đã có tài khoản" : "Chưa đăng ký"}</small>
        </button>
      ))}
      {children}
    </section>
  );
}
