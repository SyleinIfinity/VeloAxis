import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import {
  fetchMe,
  logoutAccount,
  type UserMe,
} from "./api";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;

interface AuthContextValue {
  user: UserMe | null;
  isLoading: boolean;
  setUser: (user: UserMe | null) => void;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: AUTH_ME_QUERY_KEY,
    queryFn: fetchMe,
    retry: false,
    staleTime: 30_000,
  });

  function setUser(next: UserMe | null) {
    const previous = queryClient.getQueryData<UserMe | null>(AUTH_ME_QUERY_KEY);
    if (previous?.id !== next?.id) {
      for (const key of [
        "orders",
        "addresses",
        "favorites",
        "vouchers",
        "promotions",
      ]) {
        queryClient.removeQueries({ queryKey: [key] });
      }
    }
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, next);
  }

  async function refreshUser() {
    await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
  }

  async function logout() {
    try {
      await logoutAccount();
    } finally {
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({ queryKey: ["orders"] });
      queryClient.removeQueries({ queryKey: ["addresses"] });
      queryClient.removeQueries({ queryKey: ["favorites"] });
      queryClient.removeQueries({ queryKey: ["vouchers"] });
      queryClient.removeQueries({ queryKey: ["promotions"] });
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user: query.data ?? null,
        isLoading: query.isPending,
        setUser,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("AuthProvider is missing");
  return context;
}
