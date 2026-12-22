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

type LoginMethod = "password" | "Google" | "Facebook";

const LocalAccountContext = createContext<{
  profile: LocalProfile | null;
  startPreview: (method: LoginMethod) => void;
  saveProfile: (profile: LocalProfile) => void;
  signOut: () => void;
} | null>(null);

export function LocalAccountProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const queryClient = useQueryClient();

  function startPreview(method: LoginMethod) {
    if (!isLocalAccount) return;

    const names = {
      password: "Nguyễn An",
      Google: "Lê Minh",
      Facebook: "Trần Mai",
    };
    setProfile({
      id: `local-${method.toLowerCase()}`,
      fullName: names[method],
      email: method === "Facebook" ? "" : "an@example.com",
      phone: "",
      avatar: null,
      emailVerified: method !== "Facebook",
    });
  }

  return (
    <LocalAccountContext.Provider
      value={{
        profile,
        startPreview,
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
