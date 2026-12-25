import type { AdminCategory, AdminImage, AdminProduct, AdminProductKind, AdminSku, ProductStatus } from "./admin";

export const productStatusLabels: Record<ProductStatus, string> = {
  ACTIVE: "Đang bán", DRAFT: "Bản nháp", HIDDEN: "Đang ẩn", DISCONTINUED: "Ngừng bán",
};

export const productKindLabel = (kind: AdminProductKind) => kind === "BIKE" ? "Xe đạp" : "Phụ kiện";

export function resolveNewProductKind(value: string | null): AdminProductKind | null {
  return value === "BIKE" || value === "ACCESSORY" ? value : null;
}

const bikeFields = ["Dòng xe", "Khung", "Phuộc", "Phanh", "Bộ truyền động", "Số tốc độ", "Bánh xe", "Lốp", "Trọng lượng", "Kích thước khung"];
const accessoryFields = ["Loại phụ kiện", "Chất liệu", "Chuẩn gắn", "Kích thước", "Khối lượng (g)"];
const accessorySpecificFields = ["Vòng đầu (cm)", "Độ sáng (lm)", "Chiều dài khóa (cm)", "Dung tích (ml)"];

export function productSpecFields(kind: AdminProductKind, categoryName = "", specs: Record<string, string> = {}): string[] {
  let fields = kind === "BIKE" ? bikeFields : accessoryFields;
  if (kind === "ACCESSORY") {
    const name = categoryName.toLowerCase();
    const specific = [
      ...(name.includes("mũ") ? ["Vòng đầu (cm)"] : []),
      ...(name.includes("đèn") ? ["Độ sáng (lm)"] : []),
      ...(name.includes("khóa") ? ["Chiều dài khóa (cm)"] : []),
      ...(name.includes("bình") || name.includes("nước") ? ["Dung tích (ml)"] : []),
    ];
    fields = [...fields, ...(specific.length ? specific : accessorySpecificFields)];
  }
  // Do not discard pre-existing, category-specific or custom specification keys.
  return [...new Set([...fields, ...Object.keys(specs), "Thông số khác"])];
}

export function availableStock(sku: AdminSku): number {
  return Math.max(0, sku.stockOnHand - sku.reserved);
}

export function effectiveSkuPrice(sku: AdminSku, at = Date.now()): number {
  if (!sku.salePrice) return sku.listPrice;
  if (!sku.saleStart && !sku.saleEnd) return sku.salePrice;
  const start = sku.saleStart ? Date.parse(sku.saleStart) : Number.NEGATIVE_INFINITY;
  const end = sku.saleEnd ? Date.parse(sku.saleEnd) : Number.POSITIVE_INFINITY;
  return at >= start && at <= end ? sku.salePrice : sku.listPrice;
}

export function saleScheduleLabel(sku: AdminSku, at = Date.now()): string {
  if (!sku.salePrice) return "Chưa giảm giá";
  if (sku.saleStart && at < Date.parse(sku.saleStart)) return "Sắp giảm giá";
  if (sku.saleEnd && at > Date.parse(sku.saleEnd)) return "Đã kết thúc giảm giá";
  return "Đang giảm giá";
}

export function productSummary(product: AdminProduct, at = Date.now()) {
  const prices = product.variants.map((sku) => effectiveSkuPrice(sku, at)).filter((price) => price > 0);
  return {
    image: product.images.find((image) => image.isPrimary && image.src) ?? product.images.find((image) => image.src),
    low: prices.length ? Math.min(...prices) : null,
    high: prices.length ? Math.max(...prices) : null,
    stock: product.variants.reduce((total, sku) => total + availableStock(sku), 0),
  };
}

export interface ProductFilters {
  query: string;
  kind: AdminProductKind | "all";
  status: ProductStatus | "all";
  category: string;
  brand: string;
}

export const emptyProductFilters: ProductFilters = { query: "", kind: "all", status: "all", category: "all", brand: "all" };

export function filterProducts(products: readonly AdminProduct[], filters: ProductFilters): AdminProduct[] {
  const query = filters.query.trim().toLowerCase();
  return products.filter((product) =>
    [product.name, product.slug, ...product.variants.map((sku) => sku.sku)].join(" ").toLowerCase().includes(query) &&
    (filters.kind === "all" || product.kind === filters.kind) &&
    (filters.status === "all" || product.status === filters.status) &&
    (filters.category === "all" || product.categoryId === filters.category) &&
    (filters.brand === "all" || product.brandId === filters.brand),
  );
}

export function skuPriceError(listPrice: number, salePrice?: number, start?: string, end?: string, allowZero = false): string {
  if (!Number.isSafeInteger(listPrice) || listPrice < (allowZero ? 0 : 1)) return allowZero ? "Giá niêm yết phải là số nguyên VND không âm." : "Giá niêm yết phải là số nguyên VND dương.";
  if (salePrice !== undefined && (!Number.isSafeInteger(salePrice) || salePrice <= 0 || salePrice >= listPrice)) return "Giá giảm phải lớn hơn 0, là số nguyên VND và thấp hơn giá niêm yết.";
  if (Boolean(start) !== Boolean(end) || (start && end && (!Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end)) || Date.parse(start) >= Date.parse(end))) || ((start || end) && !salePrice)) return "Lịch giảm giá cần có giá giảm, đủ hai mốc hợp lệ và bắt đầu trước khi kết thúc.";
  return "";
}

export function skuStockError(sku: AdminSku): string {
  return !Number.isSafeInteger(sku.stockOnHand) || !Number.isSafeInteger(sku.reserved) || sku.reserved < 0 || sku.stockOnHand < sku.reserved
    ? "Tồn thực và lượng đang giữ phải là số nguyên không âm; tồn thực không thấp hơn lượng đang giữ."
    : "";
}

export function stockAdjustment(sku: AdminSku, direction: "INCREASE" | "DECREASE", quantity: number, reason: string) {
  const next = sku.stockOnHand + (direction === "INCREASE" ? quantity : -quantity);
  const error = !Number.isSafeInteger(quantity) || quantity < 1
    ? "Số lượng phải là số nguyên dương."
    : !reason.trim() ? "Vui lòng nhập lý do điều chỉnh."
    : skuStockError({ ...sku, stockOnHand: next });
  return { next, available: next - sku.reserved, error };
}

export function validateProductDraft(
  draft: AdminProduct,
  products: readonly AdminProduct[],
  categories: readonly AdminCategory[],
  publishing: boolean,
): string[] {
  const errors: string[] = [];
  if (draft.slug && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(draft.slug)) errors.push("Đường dẫn không hợp lệ. Kiểm tra Tùy chọn đường dẫn.");
  if (draft.slug && products.some((item) => item.id !== draft.id && item.slug === draft.slug)) errors.push("Đường dẫn sản phẩm đã được sử dụng.");
  const skuNames = draft.variants.map((sku) => sku.sku.trim().toLowerCase());
  if (skuNames.some((value) => !value)) errors.push("Mỗi SKU phải có mã riêng.");
  if (new Set(skuNames).size !== skuNames.length) errors.push("Mã SKU bị trùng trong sản phẩm.");
  const used = new Set(products.filter((item) => item.id !== draft.id).flatMap((item) => item.variants.map((sku) => sku.sku.trim().toLowerCase())));
  if (skuNames.some((name) => name && used.has(name))) errors.push("Mã SKU đã được sử dụng ở sản phẩm khác.");
  const configurations = draft.variants.map((sku) => JSON.stringify([sku.color, sku.size, sku.configuration].map((value) => value.trim().toLowerCase())));
  if (new Set(configurations).size !== configurations.length) errors.push("Có tổ hợp màu, cỡ hoặc cấu hình bị trùng.");
  for (const sku of draft.variants) {
    const priceError = skuPriceError(sku.listPrice, sku.salePrice, sku.saleStart, sku.saleEnd, true);
    if (priceError) errors.push(`${sku.sku || "SKU"}: ${priceError}`);
    if (!Number.isSafeInteger(sku.price) || sku.price < 0) errors.push(`${sku.sku || "SKU"}: Giá SKU phải là số nguyên VND không âm.`);
    const stockError = skuStockError(sku);
    if (stockError) errors.push(`${sku.sku || "SKU"}: ${stockError}`);
  }
  if (publishing) {
    if (!draft.name.trim()) errors.push("Cần bổ sung: Tên sản phẩm.");
    if (!draft.slug) errors.push("Cần bổ sung: Đường dẫn sản phẩm hợp lệ.");
    if (!categories.some((item) => item.id === draft.categoryId && item.kind === draft.kind && item.active)) errors.push("Cần chọn danh mục đang hiển thị đúng loại sản phẩm.");
    if (!draft.description.trim()) errors.push("Cần bổ sung: Mô tả chi tiết.");
    if (!draft.images.some((image) => image.src.trim() && image.alt.trim())) errors.push("Cần bổ sung: Ảnh hợp lệ có mô tả.");
    const active = draft.variants.filter((sku) => sku.status === "ACTIVE");
    if (!active.length) errors.push("Cần có ít nhất một SKU đang bán.");
    else if (!active.some((sku) => !skuPriceError(sku.listPrice, sku.salePrice, sku.saleStart, sku.saleEnd) && !skuStockError(sku))) errors.push("Cần có ít nhất một SKU đang bán với giá dương và tồn kho hợp lệ.");
  }
  return [...new Set(errors)];
}

export function vietnamDateTimeInput(iso?: string): string {
  if (!iso || !Number.isFinite(Date.parse(iso))) return "";
  return new Date(Date.parse(iso) + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function fromVietnamDateTimeInput(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}:00+07:00`);
  return Number.isFinite(date.getTime()) ? date.toISOString() : undefined;
}

export function ensurePrimaryImage(images: AdminImage[]): AdminImage[] {
  const primary = images.find((image) => image.isPrimary) ?? images[0];
  return images.map((image) => ({ ...image, isPrimary: image.id === primary?.id }));
}

export function removeProductImage(product: AdminProduct, id: string): AdminProduct {
  return {
    ...product,
    images: ensurePrimaryImage(product.images.filter((image) => image.id !== id)),
    variants: product.variants.map((sku) => sku.imageId === id ? { ...sku, imageId: undefined } : sku),
  };
}
