export type Kind = "BIKE" | "ACCESSORY";
export interface Variant {
  sku?: string;
  options?: Record<string, string>;
  specs?: Record<string, string>;
  releases?: string[];
  id: string;
  color: string;
  size: string;
  price: number;
  listPrice: number;
  inStock: boolean;
  image: string;
  images?: string[];
}
export interface Product {
  productCode?: string;
  matchedIds?: string[];
  hasVoucher?: boolean;
  id: string;
  slug: string;
  name: string;
  kind: Kind;
  category: string;
  categoryName?: string;
  brand: string;
  description: string;
  highlight?: string;
  specs: Record<string, string>;
  variants: Variant[];
  images: string[];
}
export interface CatalogFilter {
  q: string;
  kind: string;
  category: string;
  brand: string;
  min?: number;
  max?: number;
  sale: boolean;
  color?: string;
  size?: string;
  releaseId?: string;
  stock: boolean;
  sort: string;
  page: number;
}
const positiveInteger = (value: string | null) =>
  value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))
    ? Number(value)
    : undefined;
export function parseFilter(params: URLSearchParams): CatalogFilter {
  return {
    q: params.get("q")?.trim() ?? "",
    kind: params.get("kind") ?? "",
    category: params.get("category_id") ?? "",
    brand: params.get("brand_id") ?? "",
    min: positiveInteger(params.get("price_min")),
    max: positiveInteger(params.get("price_max")),
    sale:
      params.get("has_voucher") === "true" ||
      params.get("sale_only") === "true",
    color: params.get("color") || undefined,
    size: params.get("size") || undefined,
    releaseId: params.get("release_id") || undefined,
    stock: params.get("in_stock") === "true",
    sort: ["name", "price_asc", "price_desc"].includes(params.get("sort") ?? "")
      ? params.get("sort")!
      : "featured",
    page: Math.max(1, positiveInteger(params.get("page")) ?? 1),
  };
}
export { money } from "@veloaxis/utils";
export function lowestPricedVariant(variants: Variant[]) {
  return variants.reduce<Variant | undefined>(
    (lowest, variant) =>
      !lowest || variant.price < lowest.price ? variant : lowest,
    undefined,
  );
}
export function matchingVariants(product: Product, filter: CatalogFilter) {
  return product.variants.filter(
    (v) =>
      (filter.min === undefined || v.price >= filter.min) &&
      (filter.max === undefined || v.price <= filter.max) &&
      (!filter.sale || v.price < v.listPrice) &&
      (!filter.color || v.color.toLowerCase() === filter.color.toLowerCase()) &&
      (!filter.size || v.size.toLowerCase() === filter.size.toLowerCase()) &&
      (!filter.releaseId || v.releases?.includes(filter.releaseId)) &&
      (!filter.stock || v.inStock),
  );
}
export const pageSize = 12;
export function queryProducts(products: Product[], filter: CatalogFilter) {
  const normalize = (text: string) =>
    text
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .toLowerCase();
  const items = products
    .filter(
      (p) =>
        (!filter.kind || p.kind === filter.kind) &&
        (!filter.category || p.category === filter.category) &&
        (!filter.brand || p.brand === filter.brand) &&
        [
          p.name,
          p.productCode ?? "",
          ...p.variants.map((v) => v.sku ?? v.id),
        ].some((text) => normalize(text).includes(normalize(filter.q))),
    )
    .map((p) => ({
      ...p,
      variants: matchingVariants(p, filter).filter(
        (v) =>
          !filter.q ||
          normalize(p.name).includes(normalize(filter.q)) ||
          normalize(p.productCode ?? "").includes(normalize(filter.q)) ||
          normalize(v.sku ?? v.id).includes(normalize(filter.q)),
      ),
    }))
    .filter((p) => p.variants.length);
  const minPrice = (p: Product) => Math.min(...p.variants.map((v) => v.price));
  if (filter.sort === "name")
    items.sort((a, b) => a.name.localeCompare(b.name, "vi"));
  if (filter.sort === "price_asc")
    items.sort((a, b) => minPrice(a) - minPrice(b));
  if (filter.sort === "price_desc")
    items.sort((a, b) => minPrice(b) - minPrice(a));
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(filter.page, pages);
  return {
    items: items.slice((page - 1) * pageSize, page * pageSize),
    total,
    pages,
    page,
  };
}
