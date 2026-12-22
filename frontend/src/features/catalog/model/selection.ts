import type { Product } from "./catalog";

// A filtered summary contains only matching variants (including sale collections).
// Use the same variant for the picture, price and all three card links.
export function cardVariant(product: Product, preferredId?: string) {
  return (
    product.variants.find((v) => v.id === preferredId) ??
    product.variants.reduce<(typeof product.variants)[number] | undefined>(
      (best, v) => (!best || v.price < best.price ? v : best),
      undefined,
    )
  );
}
export function productHref(product: Product, preferredId?: string) {
  const variant = cardVariant(product, preferredId);
  return `/products/${product.slug}${variant ? `?${new URLSearchParams({ variant: variant.id })}` : ""}`;
}
