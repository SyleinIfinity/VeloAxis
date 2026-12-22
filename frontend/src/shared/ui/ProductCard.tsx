import { useState } from "react";
import { Link } from "react-router";
import { money, type Product } from "../../features/catalog/model/catalog";
import {
  cardVariant,
  productHref,
} from "../../features/catalog/model/selection";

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
  const cheapest = cardVariant(product, variantId);
  if (!cheapest) return null;
  const href = productHref(product, cheapest.id);
  const prices = product.variants.map((v) => v.price);
  const min = Math.min(...prices),
    max = Math.max(...prices);
  const sale = product.variants.some((v) => v.price < v.listPrice);
  const lowestOnSale = cheapest.price < cheapest.listPrice;
  return (
    <article className="product-card">
      <Link
        to={href}
        state={{ from }}
        className="product-picture"
        aria-label={`Ảnh ${product.name}`}
      >
        <ProductImage
          src={cheapest.image}
          alt={`${product.name}${cheapest.color ? ` — ${cheapest.color}` : ""}`}
        />
        {sale && (
          <span className="sale-tag">
            {lowestOnSale ? "Đang giảm giá" : "Có phiên bản giảm giá"}
          </span>
        )}
      </Link>
      <div className="card-body">
        <div className="card-meta">
          <span>{product.brand}</span>
          <StockBadge inStock={cheapest.inStock} />
        </div>
        <h3>
          <Link to={href} state={{ from }}>
            {product.name}
          </Link>
        </h3>
        <p className="card-description">
          {product.highlight ?? product.description}
        </p>
        <div className="card-pricing">
          <div className={`price ${lowestOnSale ? "on-sale" : ""}`}>
            {!variantId && min !== max && <small>Từ </small>}
            {money(cheapest.price)}
          </div>
          {lowestOnSale && (
            <del className="original-price">{money(cheapest.listPrice)}</del>
          )}
        </div>
        <Link className="card-link" to={href} state={{ from }}>
          Xem chi tiết <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </article>
  );
}
