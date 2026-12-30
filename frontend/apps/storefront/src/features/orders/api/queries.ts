import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import type { NavigateFunction } from "react-router";
import { getOrderRepository, isLocalOrders, type Owner } from "./repository";
import { OrderError, type Order } from "@veloaxis/domain/order-model";
import {
  getAccountOrder,
  listAccountOrders,
  resumeAccountPayment,
  type OrderFilters,
} from "./accountApi";

export const listKey = (owner: Owner) => ["orders", "list", owner.id] as const;
export const detailKey = (owner: Owner, id: string) =>
  ["orders", "detail", owner.id, id] as const;

// Tới hạn chỉ đọc lại đơn. Kết quả hết hạn hoặc đối soát do nguồn dữ liệu quyết định.
function useDeadlineRefresh(orders: Order[], refetch: () => Promise<unknown>) {
  const deadline = Math.min(
    ...orders
      .filter(
        (order) =>
          order.status === "PENDING_PAYMENT" && order.checkout_eligible,
      )
      .map((order) => Date.parse(order.payment_deadline))
      .filter((time) => time > Date.now()),
  );
  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(
      () => void refetch(),
      deadline - Date.now(),
    );
    return () => window.clearTimeout(timer);
  }, [deadline, refetch]);
}

export function useOrders(owner: Owner, filters: OrderFilters) {
  const query = useQuery({
    queryKey: [...listKey(owner), filters],
    queryFn: ({ signal }) => listAccountOrders(filters, signal),
    staleTime: 0,
    gcTime: 0,
  });
  useDeadlineRefresh(query.data?.items ?? [], query.refetch);
  return query;
}

export function useAccountOrder(owner: Owner, id: string) {
  const query = useQuery({
    queryKey: [...detailKey(owner, id), "api"],
    queryFn: ({ signal }) => getAccountOrder(id, signal),
    staleTime: 0,
  });
  useDeadlineRefresh(query.data ? [query.data] : [], query.refetch);
  return query;
}

export function useOrder(owner: Owner, id: string) {
  const query = useQuery({
    queryKey: detailKey(owner, id),
    queryFn: () => getOrderRepository(owner).getOrder(id),
    staleTime: 0,
    gcTime: 0,
  });
  useDeadlineRefresh(query.data ? [query.data] : [], query.refetch);
  return query;
}

export async function resumePayment(
  owner: Owner,
  id: string,
  navigate: NavigateFunction,
  scenario?: string,
) {
  if (!isLocalOrders) return resumeAccountPayment(id);
  const session = await getOrderRepository(owner, scenario).startCheckout(id);
  if (!session.checkout_url) throw new OrderError("REDIRECT_FAILED");
  if (session.checkout_url.startsWith("/")) navigate(session.checkout_url);
  else window.location.assign(session.checkout_url);
}
