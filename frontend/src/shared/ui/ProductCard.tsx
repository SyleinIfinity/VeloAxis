import { useState } from "react";
import { Link } from "react-router";
import {
  lowestPricedVariant,
  money,
  type Product,
} from "../../features/catalog/model/catalog";
import { addToCart, setCartOpen } from "../../features/cart/cart";
import { BagIcon } from "./icons";

export function ProductImage({
  src,
  alt,
  className = "",
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failedSource, setFailedSource] = useState<string>();
  return !src || failedSource === src ? (
    <div
      className={`image-placeholder ${className}`}
      role="img"
      aria-label={alt}
    >
      Ảnh chưa khả dụng
    </div>
  ) : (
    <img
      className={className}
      src={src}
      alt={alt}
      onError={() => setFailedSource(src)}
    />
  );
}
export function StockBadge({ inStock }: { inStock: boolean }) {
  return (
    <span className={`stock ${inStock ? "available" : ""}`}>
      {inStock ? "Còn hàng" : "Hết hàng"}
    </span>
  );
}
export function ProductCard({
  product,
  from,
  variantId,
  categoryName,
}: {
  categoryName?: string;
  product: Product;
  from?: string;
  variantId?: string;
}) {
  const variant =
    product.variants.find((item) => item.id === variantId) ??
    (product.variants.length === 1 ? product.variants[0] : undefined);
  const offers = variant ? [variant] : product.variants;
  const lowest = lowestPricedVariant(offers);
  if (!lowest) return null;

  const lowestOnSale = lowest.price < lowest.listPrice;
  const target = {
    pathname: `/products/${product.slug}`,
    search: variant
      ? new URLSearchParams({ variant_id: variant.id }).toString()
      : "",
  };
  const navigationState = { from };
  return (
    <article className="product-card">
      <Link
        to={target}
        state={navigationState}
        className="product-picture"
        aria-label={`Xem ảnh và chi tiết ${product.name}`}
      >
        <ProductImage src={(variant ?? offers[0]).image} alt="" />
        {lowestOnSale && (
          <span className="sale-tag">
            −{Math.round((1 - lowest.price / lowest.listPrice) * 100)}%
          </span>
        )}
      </Link>
      <div className="card-body">
        <div className="card-meta">
          <span>{categoryName ?? product.brand}</span>
          {!offers.some((v) => v.inStock) && <StockBadge inStock={false} />}
        </div>
        <h3>
          <Link to={target} state={navigationState}>
            {product.name}
          </Link>
        </h3>
        <div className="card-pricing">
          <div className={`price ${lowestOnSale ? "on-sale" : ""}`}>
            {money(lowest.price)}
          </div>
          {lowestOnSale && (
            <del className="original-price">{money(lowest.listPrice)}</del>
          )}
        </div>
      </div>
      {product.kind === "ACCESSORY" && variant?.inStock && (
        <button
          type="button"
          className="quick-add"
          aria-label={`Thêm ${product.name} vào giỏ`}
          onClick={() => {
            addToCart(variant.id, 1);
            setCartOpen(true);
          }}
        >
          <BagIcon />
        </button>
      )}
    </article>
  );
}
