import type { OrderStatus } from "@veloaxis/domain/order-model";

export function canTrack(status: OrderStatus) {
  return ["PENDING_PAYMENT","CONFIRMED","PREPARING","SHIPPING"].includes(status);
}
