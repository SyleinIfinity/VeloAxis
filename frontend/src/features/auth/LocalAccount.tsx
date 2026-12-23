import { useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useState, type ReactNode } from "react";

export const isLocalAccount =
  import.meta.env.VITE_ACCOUNT_MODE === "local" ||
  (import.meta.env.DEV && !import.meta.env.VITE_ACCOUNT_MODE);

export const previewCredentials = {
  username: "demo",
  password: "VeloAxis123!",
};

export interface LocalProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  avatar: File | null;
  emailVerified: boolean;
}

export const socialProviders = ["Google", "Facebook"] as const;
export type SocialProvider = (typeof socialProviders)[number];

type SocialIdentity = Pick<
  LocalProfile,
  "fullName" | "email" | "emailVerified"
> & {
  id: string;
  registered: boolean;
};

const socialIdentities: Record<SocialProvider, readonly SocialIdentity[]> = {
  Google: [
    {
      id: "google-minh",
      fullName: "Lê Minh",
      email: "an@example.com",
      emailVerified: true,
      registered: true,
    },
    {
      id: "google-linh",
      fullName: "Mai Linh",
      email: "linh@example.com",
      emailVerified: true,
      registered: false,
    },
  ],
  Facebook: [
    {
      id: "facebook-mai",
      fullName: "Trần Mai",
      email: "",
      emailVerified: false,
      registered: true,
    },
    {
      id: "facebook-khoi",
      fullName: "Vũ Khôi",
      email: "",
      emailVerified: false,
      registered: false,
    },
  ],
};

const registrationsKey = "veloaxis-preview-social-registrations";

function readPreviewRegistrations(): string[] {
  if (!isLocalAccount) return [];
  try {
    return sessionStorage.getItem(registrationsKey)?.split(",") ?? [];
  } catch {
    return [];
  }
}

function profileFromIdentity({
  id,
  fullName,
  email,
  emailVerified,
}: SocialIdentity): LocalProfile {
  return { id, fullName, email, emailVerified, phone: "", avatar: null };
}

const LocalAccountContext = createContext<{
  profile: LocalProfile | null;
  startPasswordPreview: () => void;
  getSocialIdentities: (provider: SocialProvider) => SocialIdentity[];
  signInWithSocial: (provider: SocialProvider, id: string) => void;
  registerWithSocial: (
    provider: SocialProvider,
    id: string,
  ) => "created" | "exists" | "unavailable";
  saveProfile: (profile: LocalProfile) => void;
  signOut: () => void;
} | null>(null);

export function LocalAccountProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [registrations, setRegistrations] = useState(readPreviewRegistrations);
  const queryClient = useQueryClient();

  function startPasswordPreview() {
    if (!isLocalAccount) return;

    setProfile({
      id: "local-password",
      fullName: "Nguyễn An",
      email: "an@example.com",
      phone: "",
      avatar: null,
      emailVerified: true,
    });
  }

  function getSocialIdentities(provider: SocialProvider) {
    return socialIdentities[provider].map((identity) => ({
      ...identity,
      registered: identity.registered || registrations.includes(identity.id),
    }));
  }

  function signInWithSocial(provider: SocialProvider, id: string) {
    if (!isLocalAccount) return;
    const identity = getSocialIdentities(provider).find(
      (option) => option.id === id,
    );
    if (identity?.registered) setProfile(profileFromIdentity(identity));
  }

  function registerWithSocial(provider: SocialProvider, id: string) {
    if (!isLocalAccount) return "unavailable";
    const identity = getSocialIdentities(provider).find(
      (option) => option.id === id,
    );
    if (!identity) return "unavailable";
    if (identity.registered) return "exists";

    const next = [...registrations, identity.id];
    setRegistrations(next);
    try {
      // Store only demo identity IDs. The active profile stays in memory.
      sessionStorage.setItem(registrationsKey, next.join(","));
    } catch {
      // The preview still works until reload when storage is unavailable.
    }
    setProfile(profileFromIdentity(identity));
    return "created";
  }

  return (
    <LocalAccountContext.Provider
      value={{
        profile,
        startPasswordPreview,
        getSocialIdentities,
        signInWithSocial,
        registerWithSocial,
        saveProfile: (next) => setProfile((current) => (current ? next : null)),
        signOut: () => {
          queryClient.removeQueries({ queryKey: ["orders"] });
          setProfile(null);
        },
      }}
    >
      {children}
    </LocalAccountContext.Provider>
  );
}

export function useLocalAccount() {
  const account = useContext(LocalAccountContext);
  if (!account) throw new Error("LocalAccountProvider is missing");
  return account;
}
