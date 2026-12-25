import type { Order, OrderStatus, PaymentStatus } from "../../orders/model";

export type AdminProductKind = "BIKE" | "ACCESSORY";
export type ProductStatus = "DRAFT" | "ACTIVE" | "HIDDEN" | "DISCONTINUED";
export type SkuStatus = "ACTIVE" | "HIDDEN";

export interface AdminImage {
  id: string;
  src: string;
  alt: string;
  isPrimary: boolean;
  variantIds: string[];
}

export interface StockMovement {
  id: string;
  createdAt: string;
  direction: "INCREASE" | "DECREASE";
  quantity: number;
  reason: string;
  stockAfter: number;
}

export interface AdminSku {
  id: string;
  sku: string;
  color: string;
  size: string;
  configuration: string;
  price: number;
  listPrice: number;
  salePrice?: number;
  saleStart?: string;
  saleEnd?: string;
  status: SkuStatus;
  stockOnHand: number;
  reserved: number;
  imageId?: string;
  stockMovements?: StockMovement[];
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  kind: AdminProductKind;
  categoryId: string;
  brandId: string | null;
  model: string;
  year: number | null;
  shortDescription: string;
  description: string;
  warranty: string;
  specs: Record<string, string>;
  images: AdminImage[];
  variants: AdminSku[];
  status: ProductStatus;
  updatedAt: string;
}

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  kind: AdminProductKind;
  parentId: string | null;
  description: string;
  image: string;
  sortOrder: number;
  active: boolean;
}

export interface AdminBrand {
  id: string;
  name: string;
  slug: string;
  country: string;
  description: string;
  logo: string;
  active: boolean;
}

export interface PaymentAttempt {
  id: string;
  createdAt: string;
  amount: number;
  status: PaymentStatus;
  reference: string;
}

export type EmailStatus = "QUEUED" | "SENDING" | "ACCEPTED" | "FAILED" | "UNKNOWN";
export interface EmailLog {
  id: string;
  recipient: string;
  createdAt: string;
  status: EmailStatus;
  provider: string;
}

export interface AdminOrder extends Order {
  history: (Order["history"][number] & { actor?: string; reason?: string })[];
  payments: PaymentAttempt[];
  emails: EmailLog[];
  reconciliationRequested?: boolean;
  cancelReason?: string;
  cancelRequestedAt?: string;
  reconciliationRequestedAt?: string;
}

export type OrderStatusLabel = Record<OrderStatus, string>;
export type PaymentStatusLabel = Record<PaymentStatus, string>;
