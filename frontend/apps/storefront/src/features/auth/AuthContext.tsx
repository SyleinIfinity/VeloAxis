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
    refetchOnWindowFocus: false,
  });
  const { refetch } = query;
  useLayoutEffect(() => {
    // Mark the shared /me query as fetching before any chat resumes. The check
    // must outlive the current screen, including when leaving checkout.
    function verifyOwner() {
      if (document.hidden) return;
      if (queryClient.getQueryData(AUTH_ME_QUERY_KEY) === undefined) {
        // An in-flight first load would otherwise be reused after a tab switch.
        void queryClient.cancelQueries({ queryKey: AUTH_ME_QUERY_KEY });
      }
      void refetch({ cancelRefetch: true });
    }
    function restore(event: PageTransitionEvent) {
      if (event.persisted) verifyOwner();
    }
    window.addEventListener("visibilitychange", verifyOwner, true);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("visibilitychange", verifyOwner, true);
      window.removeEventListener("pageshow", restore);
    };
  }, [queryClient, refetch]);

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
    const auth = queryClient.getQueryState<UserMe | null>(AUTH_ME_QUERY_KEY);
    if (active.current !== lifetime || auth?.data?.id !== owner) return;
    // A late profile mutation is not proof of who owns the current cookie.
    if (
      next &&
      next.id === owner &&
      (auth?.fetchStatus !== "idle" || auth.status !== "success")
    ) {
      void refreshUser();
      return;
    }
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
