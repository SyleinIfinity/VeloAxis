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
  const query = useQuery({
    queryKey: INTERNAL_AUTH_ME_QUERY_KEY,
    queryFn: fetchInternalMe,
    retry: false,
    staleTime: 30_000,
  });

  function setInternalUser(next: InternalMe | null) {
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
      queryClient.setQueryData(INTERNAL_AUTH_ME_QUERY_KEY, null);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "auth" });
    }
  }

  return (
    <InternalAuthContext.Provider
      value={{
        internalUser: query.data ?? null,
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
