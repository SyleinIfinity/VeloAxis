import { api, mutationHeaders, resultData } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { orderPath } from "../../shared/utils/orderPath";

export type Notification = components["schemas"]["NotificationDTO"];
export const inboxKeys = {
  customer: (customerId: string) => ["notifications", customerId] as const,
  page: (customerId: string, unread: boolean, page: number) =>
    [
      ...inboxKeys.customer(customerId),
      unread ? "unread" : "all",
      page,
    ] as const,
};

export function notificationTarget(path: string) {
  if (path === "/account/vouchers") return path;
  const prefix = "/account/orders/";
  return path.startsWith(prefix) ? orderPath(path.slice(prefix.length)) : null;
}

function validNotification(item: Notification) {
  return (
    typeof item?.id === "string" &&
    !!item.id &&
    typeof item.title === "string" &&
    !!item.title.trim() &&
    typeof item.body === "string" &&
    typeof item.target_path === "string" &&
    typeof item.created_at === "string" &&
    Number.isFinite(Date.parse(item.created_at)) &&
    (item.read_at === null ||
      (typeof item.read_at === "string" &&
        Number.isFinite(Date.parse(item.read_at))))
  );
}

export async function fetchNotifications(
  unread: boolean,
  page: number,
  signal: AbortSignal,
) {
  const message = "Chưa tải được thông báo.";
  // unread=false requests read messages only. Omit the filter for the full inbox.
  const data = resultData(
    await api.GET("/api/v1/me/notifications", {
      params: {
        query: { page, page_size: 20, ...(unread ? { unread: true } : {}) },
      },
      signal,
    }),
    message,
  );
  if (
    data.page !== page ||
    data.page_size !== 20 ||
    !Number.isSafeInteger(data.total) ||
    data.total < 0 ||
    !Array.isArray(data.items) ||
    data.items.length > 20 ||
    data.items.length > data.total ||
    !data.items.every(
      (item) => validNotification(item) && (!unread || item.read_at === null),
    )
  )
    throw new Error(message);
  return data;
}

export async function markNotificationRead(id: string) {
  const message = "Chưa đánh dấu được thông báo.";
  const item = resultData(
    await api.PATCH("/api/v1/me/notifications/{notification_id}", {
      headers: mutationHeaders,
      params: { path: { notification_id: id } },
      body: { read: true },
    }),
    message,
  );
  if (!validNotification(item) || item.id !== id || !item.read_at)
    throw new Error(message);
  return item;
}
