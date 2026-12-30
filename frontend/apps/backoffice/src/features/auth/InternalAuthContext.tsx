import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, type ReactNode } from "react";
import {
  fetchInternalMe,
  logoutInternal,
  type InternalMe,
} from "./api";

export const INTERNAL_AUTH_ME_QUERY_KEY = ["auth", "internal", "me"] as const;

interface InternalAuthContextValue {
  internalUser: InternalMe | null;
  isLoading: boolean;
  setInternalUser: (user: InternalMe | null) => void;
  refreshInternalUser: () => Promise<void>;
  logout: () => Promise<void>;
}

const InternalAuthContext = createContext<InternalAuthContextValue | null>(null);

export function InternalAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  function clearPrivateQueries() {
    const filter = { predicate: (q: { queryKey: readonly unknown[] }) => q.queryKey[0] !== "auth" };
    void queryClient.cancelQueries(filter);
    queryClient.removeQueries(filter);
  }

  function sessionChanged(next: InternalMe | null) {
    const previous = queryClient.getQueryData<InternalMe | null>(INTERNAL_AUTH_ME_QUERY_KEY);
    return !next || previous?.id !== next.id || previous?.username !== next.username || previous?.role !== next.role || previous?.status !== next.status;
  }

  const query = useQuery({
    queryKey: INTERNAL_AUTH_ME_QUERY_KEY,
    queryFn: async ({ signal }) => {
      try {
        const next = await fetchInternalMe(signal);
        if (!signal.aborted && sessionChanged(next)) clearPrivateQueries();
        return next;
      } catch (error) {
        if (!signal.aborted) clearPrivateQueries();
        throw error;
      }
    },
    retry: false,
    staleTime: 30_000,
  });

  function setInternalUser(next: InternalMe | null) {
    void queryClient.cancelQueries({ queryKey: INTERNAL_AUTH_ME_QUERY_KEY, exact: true });
    if (sessionChanged(next)) clearPrivateQueries();
    queryClient.setQueryData(INTERNAL_AUTH_ME_QUERY_KEY, next);
  }

  async function refreshInternalUser() {
    await queryClient.invalidateQueries({
      queryKey: INTERNAL_AUTH_ME_QUERY_KEY,
    });
  }

  async function logout() {
    try {
      await logoutInternal();
    } finally {
      setInternalUser(null);
    }
  }

  return (
    <InternalAuthContext.Provider
      value={{
        internalUser: query.isError ? null : query.data ?? null,
        isLoading: query.isPending,
        setInternalUser,
        refreshInternalUser,
        logout,
      }}
    >
      {children}
    </InternalAuthContext.Provider>
  );
}

export function useInternalAuth(): InternalAuthContextValue {
  const context = useContext(InternalAuthContext);
  if (!context) throw new Error("InternalAuthProvider is missing");
  return context;
}
