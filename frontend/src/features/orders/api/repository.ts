import { isLocalAccount } from "../../auth/LocalAccount";
import { isLocalCatalog } from "../../catalog/api/repository";
import type {
  CartLine,
  CheckoutSession,
  CreateOrderInput,
  Order,
  Quote,
  ShippingAddress,
} from "../model";
import { createLocalOrderRepository } from "./localRepository";

export interface Owner {
  id: string;
  email: string;
}
export interface OrderRepository {
  quote: (items: CartLine[], address?: ShippingAddress) => Promise<Quote>;
  createOrder: (
    input: CreateOrderInput,
    idempotencyKey: string,
  ) => Promise<Order>;
  getOrder: (id: string) => Promise<Order>;
  listOrders: () => Promise<Order[]>;
  startCheckout: (orderId: string) => Promise<CheckoutSession>;
  cancel: (orderId: string) => Promise<Order>;
}

export const isLocalOrders = isLocalAccount && isLocalCatalog;

export function getOrderRepository(
  owner: Owner,
  scenario?: string,
): OrderRepository {
  if (!isLocalOrders) throw new Error("Đơn hàng chưa được kết nối API.");
  return createLocalOrderRepository(owner, scenario, owner.id === "local-password");
}
