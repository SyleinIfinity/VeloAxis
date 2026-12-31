import { api, resultData } from "./client";
import type { components } from "./generated/schema";

type Conversation = components["schemas"]["Conversation"];
type Channel =
  | "/api/v1/support/conversations"
  | "/api/v1/staff/support/conversations"
  | "/api/v1/admin/support/conversations";
export type ConversationPage = components["schemas"]["ConversationPage"];

export async function fetchSupportQueue(
  channel: Channel,
  signal: AbortSignal,
  page: number,
  pageSize: number,
  selected: string,
  status?: Conversation["status"],
) {
  const response = await api.GET(channel, {
    signal,
    params: { query: { page, page_size: pageSize, status } },
  });
  const data = resultData(response, "Không tải được danh sách tư vấn.");
  // The earlier API returned a single list. Accept both during a rolling upgrade.
  const queue: ConversationPage = Array.isArray(data)
    ? {
        items: data,
        page: 1,
        page_size: Math.max(data.length, 1),
        total: data.length,
        unread_total: data.reduce((sum, item) => sum + item.unread, 0),
      }
    : data;
  let current = queue.items.find((item) => item.id === selected);
  if (selected && !current && !signal.aborted) {
    // Incoming messages can move an open thread across pages. Recheck access
    // using the detail endpoint instead of reusing an old assignment.
    const detail = await api.GET(`${channel}/{key}`, {
      signal,
      params: { path: { key: selected } },
    });
    if (detail.response.status !== 404) {
      const item = resultData(detail, "Không tải được cuộc tư vấn.");
      if (!status || item.status === status) current = item;
    }
  }
  return { queue, current };
}

export function lastSupportPage(queue: ConversationPage) {
  return Math.max(1, Math.ceil(queue.total / queue.page_size));
}
