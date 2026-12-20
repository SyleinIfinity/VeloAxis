import { useState } from "react";
import { Link } from "react-router";
import { money, type Product } from "../../features/catalog/model/catalog";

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
}: {
  product: Product;
  from?: string;
}) {
  const prices = product.variants.map((v) => v.price);
  const min = Math.min(...prices),
    max = Math.max(...prices);
  const sale = product.variants.some((v) => v.price < v.listPrice);
  const cheapest = product.variants.find((v) => v.price === min)!;
  const lowestOnSale = cheapest.price < cheapest.listPrice;
  return (
    <article className="product-card">
      <Link
        to={`/products/${product.slug}`}
        state={{ from }}
        className="product-picture"
        tabIndex={-1}
        aria-hidden="true"
      >
        <ProductImage src={product.variants[0].image} alt={product.name} />
        {sale && (
          <span className="sale-tag">
            {lowestOnSale ? "Đang giảm giá" : "Có phiên bản giảm giá"}
          </span>
        )}
      </Link>
      <div className="card-body">
        <div className="card-meta">
          <span>{product.brand}</span>
          <StockBadge inStock={product.variants.some((v) => v.inStock)} />
        </div>
        <h3>
          <Link to={`/products/${product.slug}`} state={{ from }}>
            {product.name}
          </Link>
        </h3>
        <p className="card-description">{product.description}</p>
        <div className={`price ${lowestOnSale ? "on-sale" : ""}`}>
          {min !== max && <small>Từ </small>}
          {money(min)}
        </div>
        {min === max && lowestOnSale && (
          <del className="original-price">{money(cheapest.listPrice)}</del>
        )}
        <Link
          className="card-link"
          to={`/products/${product.slug}`}
          state={{ from }}
        >
          Xem chi tiết <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </article>
  );
}
