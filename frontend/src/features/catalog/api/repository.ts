import type { CatalogFilter, Product } from "../model/catalog";
import { parseFilter, queryProducts } from "../model/catalog";

export const isLocalCatalog =
  import.meta.env.VITE_CATALOG_MODE === "local" ||
  (import.meta.env.DEV && !import.meta.env.VITE_CATALOG_MODE);
export interface CatalogRepository {
  list: (
    filter: CatalogFilter,
    signal: AbortSignal,
  ) => Promise<ReturnType<typeof queryProducts>>;
  detail: (slug: string, signal: AbortSignal) => Promise<Product | null>;
  variants: (
    ids: string[],
    signal: AbortSignal,
  ) => Promise<{ product: Product; variant: Product["variants"][number] }[]>;
  facets: (signal: AbortSignal) => Promise<{
    categories: { id: string; name: string; kind: string }[];
    brands: string[];
  }>;
}
async function localData(signal: AbortSignal) {
  if (!isLocalCatalog)
    throw new Error(
      "Catalog chưa được kết nối API. Liên hệ nhóm phát triển để cấu hình nguồn dữ liệu.",
    );
  const data = await import("../fixtures/products");
  signal.throwIfAborted();
  return data;
}
// Only local/test uses this adapter. Never fall back to fixtures after an API error.
export const catalogRepository: CatalogRepository = {
  list: async (filter, signal) =>
    queryProducts((await localData(signal)).products, filter),
  detail: async (slug, signal) =>
    (await localData(signal)).products.find((p) => p.slug === slug) ?? null,
  variants: async (ids, signal) =>
    (await localData(signal)).products.flatMap((product) =>
      product.variants
        .filter((variant) => ids.includes(variant.id))
        .map((variant) => ({ product, variant })),
    ),
  facets: async (signal) => {
    const data = await localData(signal);
    return {
      categories: data.categories,
      brands: [...new Set(data.products.map((p) => p.brand))],
    };
  },
};

export async function getHomeCollections(signal: AbortSignal) {
  const { categories, products } = await localData(signal);
  const categoryCards = categories.flatMap((category) => {
    const product = products.find(
      (item) => item.category === category.id && item.variants.length > 0,
    );
    return product ? [{ ...category, image: product.variants[0].image }] : [];
  });
  const onSale = queryProducts(
    products,
    parseFilter(new URLSearchParams({ sale_only: "true" })),
  ).items.slice(0, 3);

  return { categories: categoryCards, onSale };
}
