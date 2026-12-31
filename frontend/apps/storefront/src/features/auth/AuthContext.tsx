import { useQuery, useQueryClient } from "@tanstack/react-query";
import { inboxKeys } from "../notifications/api";
import { walletKeys } from "../vouchers/api";
import {
  createContext,
  useMemo,
  useRef,
  useLayoutEffect,
  useContext,
  type ReactNode,
} from "react";
import { fetchMe, logoutAccount, type UserMe } from "./api";

export const AUTH_ME_QUERY_KEY = ["auth", "me"] as const;

interface AuthContextValue {
  user: UserMe | null;
  isLoading: boolean;
  isError: boolean;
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
    refetchOnWindowFocus: () =>
      window.location.pathname === "/checkout" ? false : "always",
  });

  const owner = query.data?.id;
  const previous = useRef(owner);
  const lifetime = useMemo(() => ({ owner }), [owner]);
  const active = useRef(lifetime);

  useLayoutEffect(() => {
    active.current = lifetime;
    const id = previous.current;
    if (id === owner) return;

    previous.current = owner;
    const keys: (readonly unknown[])[] = [
      ["release-catalog", id ?? "guest"],
      ["promotions", id ?? "guest"],
      ["catalog", "favorites"],
    ];
    if (id)
      keys.push(
        inboxKeys.customer(id),
        walletKeys.customer(id),
        ["addresses", id],
        ["favorites", id],
        ...["list", "detail", "quote"].map((scope) => ["orders", scope, id]),
      );
    for (const queryKey of keys) queryClient.removeQueries({ queryKey });
  }, [owner, queryClient, lifetime]);

  function setUser(next: UserMe | null) {
    if (
      active.current !== lifetime ||
      queryClient.getQueryData<UserMe | null>(AUTH_ME_QUERY_KEY)?.id !== owner
    )
      return;
    void queryClient.cancelQueries({ queryKey: AUTH_ME_QUERY_KEY });
    queryClient.setQueryData(AUTH_ME_QUERY_KEY, next);
  }

  async function refreshUser() {
    await queryClient.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY });
  }

  async function logout() {
    try {
      await logoutAccount();
    } finally {
      setUser(null);
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user: query.isError ? null : (query.data ?? null),
        isLoading: query.isPending || query.isError,
        isError: query.isError,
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
