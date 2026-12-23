import { useState } from "react";
import { Link } from "react-router";
import {
  lowestPricedVariant,
  money,
  type Product,
} from "../../features/catalog/model/catalog";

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
  return failedSource === src ? (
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
}: {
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

  const multiplePrices = offers.some((item) => item.price !== lowest.price);
  const sale = offers.some((item) => item.price < item.listPrice);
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
        {sale && (
          <span className="sale-tag">
            {lowestOnSale ? "Đang giảm giá" : "Có phiên bản giảm giá"}
          </span>
        )}
      </Link>
      <div className="card-body">
        <div className="card-meta">
          <span>{product.brand}</span>
          <StockBadge inStock={offers.some((v) => v.inStock)} />
        </div>
        <h3>
          <Link to={target} state={navigationState}>
            {product.name}
          </Link>
        </h3>
        <p className="card-description">
          {product.highlight ?? product.description}
        </p>
        <div className="card-pricing">
          <div className={`price ${lowestOnSale ? "on-sale" : ""}`}>
            {multiplePrices && <small>Từ </small>}
            {money(lowest.price)}
          </div>
          {!multiplePrices && lowestOnSale && (
            <del className="original-price">{money(lowest.listPrice)}</del>
          )}
        </div>
        <Link className="card-link" to={target} state={navigationState}>
          Xem chi tiết <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </article>
  );
}
