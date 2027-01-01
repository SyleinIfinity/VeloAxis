import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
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

/** Tín hiệu hủy khi màn hình đóng; gọi hàm trả về ngay lúc bắt đầu thao tác. */
export function useScreenSignal() {
  const controller = useRef(new AbortController());
  useEffect(() => {
    // StrictMode chạy effect hai lần: lần sau cần tín hiệu mới.
    if (controller.current.signal.aborted) controller.current = new AbortController();
    return () => controller.current.abort();
  }, []);
  return () => controller.current.signal;
}

/** Back từ Stripe có thể khôi phục nguyên trang: mở lại nút đã khóa lúc chuyển đi. */
export function usePageRestore(onRestore: () => void) {
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) onRestore();
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, [onRestore]);
}

export async function resumePayment(
  owner: Owner,
  id: string,
  navigate: NavigateFunction,
  scenario?: string,
  signal?: AbortSignal,
) {
  if (!isLocalOrders) return resumeAccountPayment(id, signal);
  const session = await getOrderRepository(owner, scenario).startCheckout(id);
  if (signal?.aborted) return;
  if (!session.checkout_url) throw new OrderError("REDIRECT_FAILED");
  if (session.checkout_url.startsWith("/")) navigate(session.checkout_url);
  else window.location.assign(session.checkout_url);
}
