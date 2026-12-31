import { ProductImage } from "@veloaxis/ui/ProductImage";
export { ProductImage };
import { Link } from "react-router";
import {
  lowestPricedVariant,
  money,
  type Product,
} from "@veloaxis/domain/catalog";
import { addToCart, setCartOpen } from "../../features/cart/cart";
import { BagIcon } from "./icons";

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
  priority = false,
  categoryName,
}: {
  categoryName?: string;
  product: Product;
  from?: string;
  variantId?: string;
  priority?: boolean;
}) {
  const variant =
    product.variants.find((item) => item.id === variantId) ??
    (product.variants.length === 1 ? product.variants[0] : undefined);
  const offers = variant ? [variant] : product.variants;
  const lowest = lowestPricedVariant(offers);
  if (!lowest) return null;

  const quick = offers.filter((v) => v.inStock);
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
        <ProductImage thumbnail priority={priority} src={lowest.image} alt="" />
        {lowestOnSale && (
          <span className="sale-tag">
            −{Math.round((1 - lowest.price / lowest.listPrice) * 100)}%
          </span>
        )}
      </Link>
      <div className="card-body">
        <div className="card-meta">
          <span>{categoryName ?? product.brand}</span>
          {product.hasVoucher && offers.some((v) => v.releases?.length) && (
            <span>Có voucher</span>
          )}
          {!offers.some((v) => v.inStock) && <StockBadge inStock={false} />}
        </div>
        <h3>
          <Link to={target} state={navigationState}>
            {product.name}
          </Link>
        </h3>
        <div className="card-pricing">
          <div className={`price ${lowestOnSale ? "on-sale" : ""}`}>
            {offers.some((v) => v.price !== lowest.price) && "Từ "}
            {money(lowest.price)}
          </div>
          {lowestOnSale && (
            <del className="original-price">{money(lowest.listPrice)}</del>
          )}
        </div>
      </div>
      {quick.length > 1 && (
        <Link className="card-config" to={target} state={navigationState}>
          Chọn cấu hình
        </Link>
      )}
      {quick.length === 1 && (
        <button
          type="button"
          className="quick-add"
          aria-label={`Thêm ${product.name} vào giỏ`}
          onClick={() => {
            addToCart(quick[0].id, 1);
            setCartOpen(true);
          }}
        >
          <BagIcon />
        </button>
      )}
    </article>
  );
}
