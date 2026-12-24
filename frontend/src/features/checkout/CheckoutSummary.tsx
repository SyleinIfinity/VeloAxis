import type { ReactNode } from "react";
import { ProductImage } from "../../shared/ui/ProductCard";
import { money } from "../catalog/model/catalog";
import type { Quote } from "../orders/model";

export function CheckoutSummary({
  quote,
  previous,
  children,
}: {
  quote: Quote;
  previous?: Quote;
  children?: ReactNode;
}) {
  return (
    <section className="shop-card checkout-summary" aria-labelledby="summary-title">
      <h2 id="summary-title">Đơn hàng của bạn</h2>
      <ul>
        {quote.items.map((line, i) => (
          <li key={line.variant_id}>
            <ProductImage src={line.image} alt={line.product_name} />
            <div>
              <strong>{line.product_name}</strong>
              <span>
                {[line.color, line.size].filter(Boolean).join(" · ")} × {line.quantity}
              </span>
            </div>
            <div className="line-price">
              {previous && previous.items[i].unit_price !== line.unit_price && (
                <del>{money(previous.items[i].unit_price * line.quantity)}</del>
              )}
              {money(line.line_total)}
            </div>
          </li>
        ))}
      </ul>
      <dl>
        <div>
          <dt>Phí giao hàng</dt>
          <dd>{quote.shipping_fee ? money(quote.shipping_fee) : "Miễn phí"}</dd>
        </div>
        <div className="summary-total">
          <dt>Tổng tiền</dt>
          <dd>{money(quote.total)}</dd>
        </div>
      </dl>
      {children}
    </section>
  );
}
