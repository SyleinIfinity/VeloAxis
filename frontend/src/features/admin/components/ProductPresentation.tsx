import { AdminIcon, formatVnd } from "./AdminUI";
import { productStatusLabels, productSummary } from "../model/products";
import type { AdminProduct, ProductStatus } from "../model/admin";

export function ProductStatusBadge({ status }: { status: ProductStatus }) {
  const tone = { ACTIVE: "success", DRAFT: "neutral", HIDDEN: "warning", DISCONTINUED: "danger" }[status];
  return <span className={`admin-badge ${tone}`}><i />{productStatusLabels[status]}</span>;
}

export function ProductPicture({ src, alt, className }: { src?: string; alt: string; className?: string }) {
  return <div className={`admin-product-picture ${className ?? ""}`}>{src ? <img src={src} alt={alt} /> : <AdminIcon name="package" size={28} />}</div>;
}

export function formatProductRange(product: AdminProduct) {
  const { low, high } = productSummary(product);
  return low === null || high === null ? "Chưa có giá" : low === high ? formatVnd(low) : `${formatVnd(low)} – ${formatVnd(high)}`;
}
