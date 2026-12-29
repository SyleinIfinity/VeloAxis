import type { ReactNode } from "react";
import type { OrderStatus, PaymentStatus } from "@veloaxis/domain/order-model";

type ProductStatus = "DRAFT" | "ACTIVE" | "HIDDEN" | "DISCONTINUED";

const iconPaths: Record<string, string> = {
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  layers: "m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5",
  tag: "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8ZM7.5 7.5h.01",
  bike: "M5.5 17.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM18.5 17.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM5.5 14h5l-2-6H6m2.5 0h5l2 6h-6l4-6h2",
  package: "m12 3 9 5v8l-9 5-9-5V8l9-5Zm-9 5 9 5 9-5M12 13v8M7.5 5.5l9 5",
  shopping: "M3 4h2l2 12h11l3-9H6m3 13h.01M17 20h.01",
  chat: "M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z",
  search: "m20 20-4.5-4.5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z",
  plus: "M12 5v14M5 12h14",
  chevron: "m9 18 6-6-6-6",
  down: "m6 9 6 6 6-6",
  back: "m15 18-6-6 6-6M9 12h12",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m18 6-12 12M6 6l12 12",
  logout: "M10 17l5-5-5-5m5 5H3m9-9h6a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3h-6",
  user: "M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 12h4",
  edit: "m16 4 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Zm10 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm0-16v6l4 2",
  check: "m5 12 4 4L19 6",
  alert: "M12 9v4m0 4h.01M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.7L13.7 3.9a2 2 0 0 0-3.4 0Z",
  filter: "M4 6h16M7 12h10m-7 6h4",
  calendar: "M8 2v4m8-4v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14H3V6a2 2 0 0 1 2-2Z",
  refresh: "M20 7v5h-5M4 17v-5h5m-4-3a8 8 0 0 1 13.5-3L20 12M4 12l1.5 6a8 8 0 0 0 13.5-3",
  download: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
  info: "M12 16v-4m0-4h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  stop: "M6 6h12v12H6z",
};

export function AdminIcon({ name, size = 18 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={iconPaths[name] ?? iconPaths.grid} />
    </svg>
  );
}

export function formatVnd(value: number) {
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 }).format(value);
}
export function formatDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
}
export function formatDateOnly(value: string) {
  return new Intl.DateTimeFormat("vi-VN", { dateStyle: "medium", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(value));
}

const productStatus: Record<ProductStatus, [string, string]> = {
  DRAFT: ["Bản nháp", "neutral"], ACTIVE: ["Đang bán", "success"], HIDDEN: ["Đang ẩn", "warning"], DISCONTINUED: ["Ngừng bán", "danger"],
};
const orderStatus: Record<OrderStatus, [string, string]> = {
  RETURNED: ["Đã nhận lại hàng", "neutral"],
  PENDING_PAYMENT: ["Chờ thanh toán", "warning"], CONFIRMED: ["Đã xác nhận", "info"], PREPARING: ["Đang chuẩn bị", "info"], SHIPPING: ["Đang giao", "info"], COMPLETED: ["Hoàn thành", "success"], CANCELLED: ["Đã hủy", "danger"], EXPIRED: ["Hết hạn", "neutral"],
};
const paymentStatus: Record<PaymentStatus, [string, string]> = {
  REFUNDED: ["Đã hoàn tiền", "info"],
  CREATING: ["Đang tạo phiên", "neutral"], PENDING: ["Chờ thanh toán", "warning"], PROCESSING: ["Đang xử lý", "info"], SUCCEEDED: ["Đã thu", "success"], FAILED: ["Thất bại", "danger"], EXPIRED: ["Hết hạn", "neutral"], CANCELLED: ["Đã hủy", "neutral"], REVIEW_REQUIRED: ["Cần đối soát", "danger"],
};
export function StatusBadge({ value }: { value: ProductStatus | OrderStatus | PaymentStatus | "ACTIVE" | "HIDDEN" | "LOW" | "OUT" | "QUEUED" | "SENDING" | "ACCEPTED" | "UNKNOWN" }) {
  const labels: Record<string, [string, string]> = {
    ...productStatus, ...orderStatus, ...paymentStatus,
    ACTIVE: ["Đang hoạt động", "success"], HIDDEN: ["Đang ẩn", "warning"],
    LOW: ["Sắp hết", "warning"], OUT: ["Hết hàng", "danger"],
    QUEUED: ["Chờ gửi", "neutral"], SENDING: ["Đang gửi", "info"], ACCEPTED: ["Đã tiếp nhận", "success"], UNKNOWN: ["Chưa rõ", "warning"],
  };
  const [label, tone] = labels[value] ?? [String(value), "neutral"];
  return <span className={`admin-badge ${tone}`}><i />{label}</span>;
}

export function PageHeader({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="admin-page-header"><div><div className="admin-eyebrow">{eyebrow ?? "VELOAXIS / QUẢN TRỊ"}</div><h1>{title}</h1>{description && <p>{description}</p>}</div>{action && <div className="admin-page-actions">{action}</div>}</div>;
}

export function Modal({ title, description, children, onClose, wide = false }: { title: string; description?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  return <div className="admin-modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`admin-modal${wide ? " wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}><div className="admin-modal-head"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button className="admin-icon-button" onClick={onClose} aria-label="Đóng"><AdminIcon name="close" /></button></div>{children}</section></div>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return <div className="admin-empty"><div className="admin-empty-icon"><AdminIcon name="package" size={24} /></div><h3>{title}</h3><p>{description}</p>{action}</div>;
}
