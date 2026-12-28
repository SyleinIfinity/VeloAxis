import { liveCatalog } from "./live";
import type { CatalogFilter, Product } from "@veloaxis/domain/catalog";
import { parseFilter, queryProducts } from "@veloaxis/domain/catalog";

export const isLocalCatalog = import.meta.env.VITE_CATALOG_MODE === "fixture";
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
    categories: { id: string; name: string; kind: string; image?: string }[];
    brands: { id: string; name: string }[];
  }>;
}
async function localData(signal: AbortSignal) {
  const data = await import("@veloaxis/domain/products");
  signal.throwIfAborted();
  return {
    ...data,
    products: data.products.map((product) => ({
      ...product,
      categoryName: data.categories.find(
        (category) => category.id === product.category,
      )?.name,
    })),
  };
}
// Only local/test uses this adapter. Never fall back to fixtures after an API error.
const fixtureCatalog: CatalogRepository = {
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
      brands: [...new Set(data.products.map((p) => p.brand))].map((name) => ({
        id: name,
        name,
      })),
    };
  },
};

export const catalogRepository = isLocalCatalog ? fixtureCatalog : liveCatalog;

export async function getHomeCollections(signal: AbortSignal) {
  if (!isLocalCatalog) {
    const [facets, products] = await Promise.all([
      liveCatalog.facets(signal),
      liveCatalog.list(parseFilter(new URLSearchParams()), signal),
    ]);
    return {
      categories: facets.categories.map((category) => ({
        ...category,
        image: category.image ?? "",
      })),
      featured: products.items.slice(0, 3),
    };
  }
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

  return { categories: categoryCards, featured: onSale };
}
