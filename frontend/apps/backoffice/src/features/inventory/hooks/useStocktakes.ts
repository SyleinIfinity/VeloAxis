import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@veloaxis/api-client";
import { useInternalAuth } from "../../auth/InternalAuthContext";
import type { Stocktake } from "../api/stocktakes";

export function useStocktakeScope() {
  const { internalUser } = useInternalAuth();
  return {
    reviewer: internalUser?.role === "ADMIN",
    key: ["stocktakes", internalUser?.employee_code] as const,
  };
}

export function useStocktakeMutation<T>(
  save: (body: T) => Promise<Stocktake>,
  onSaved?: (stocktake: Stocktake) => void,
) {
  const { key } = useStocktakeScope();
  const cache = useQueryClient();
  return useMutation({
    mutationFn: save,
    onSuccess: async (ticket) => {
      const detailKey = [...key, "detail", ticket.id];
      await cache.cancelQueries({ queryKey: detailKey });
      cache.setQueryData(detailKey, ticket);
      void cache.invalidateQueries({ queryKey: [...key, "list"] });
      void cache.invalidateQueries({ queryKey: ["admin", "audit"] });
      if (ticket.status === "APPROVED") {
        for (const queryKey of [
          ["staff", "inventory"],
          ["admin", "summary"],
          ["admin-catalog"],
          ["admin-inventory"],
          [...key, "stock"],
        ]) {
          void cache.invalidateQueries({ queryKey });
        }
      }
      onSaved?.(ticket);
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void cache.invalidateQueries({ queryKey: key });
      }
    },
  });
}
