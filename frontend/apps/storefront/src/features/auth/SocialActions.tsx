import type { AuthProviders, OAuthProvider } from "./api";

const providerMeta: { id: OAuthProvider; label: string; icon: string }[] = [
  { id: "google", label: "Google", icon: "/storefront/sign-in/google.png" },
  { id: "facebook", label: "Facebook", icon: "/storefront/sign-in/facebook.png" },
];

export function SocialActions({
  action,
  providers,
  onChoose,
  disabled,
}: {
  action: "Đăng ký bằng" | "Đăng nhập với";
  providers: AuthProviders;
  onChoose: (provider: OAuthProvider) => void;
  disabled?: boolean;
}) {
  const enabled = providerMeta.filter(({ id }) => providers[id]);
  if (enabled.length === 0) return null;

  return (
    <>
      <p className="auth-divider">Hoặc</p>
      <div className="social-actions">
        {enabled.map(({ id, label, icon }) => (
          <button
            key={id}
            type="button"
            className="button provider-button"
            onClick={() => onChoose(id)}
            disabled={disabled}
          >
            <img src={icon} alt="" width={18} height={18} />
            {action} {label}
          </button>
        ))}
      </div>
    </>
  );
}
