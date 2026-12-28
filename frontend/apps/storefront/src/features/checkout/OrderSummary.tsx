import { ProductImage } from "../../shared/ui/ProductCard";
import { money } from "@veloaxis/domain/catalog";
import type { Quote } from "@veloaxis/domain/order-model";

export function OrderSummary({
  quote,
  previous,
  showLineTotals = false,
}: {
  quote: Quote;
  previous?: Quote;
  showLineTotals?: boolean;
}) {
  return (
    <section className="profile-card order-summary" aria-labelledby="summary-title">
      <h2 id="summary-title">Đơn hàng của bạn</h2>
      {quote.items.map((line, i) => (
        <div className="order-line" key={line.variant_id}>
          <ProductImage src={line.image} alt={line.product_name} />
          <div>
            <strong>{line.product_name}</strong>
            <p>{[line.color, line.size].filter(Boolean).join(" · ")}</p>
            <p>SKU: {line.sku}</p>
            <p>Số lượng: {line.quantity}</p>
            <p>
              Đơn giá:{" "}
              {previous && previous.items[i].unit_price !== line.unit_price && (
                <del>{money(previous.items[i].unit_price)}</del>
              )}{" "}
              {money(line.unit_price)}
            </p>
            {showLineTotals && <strong>Thành tiền: {money(line.line_total)}</strong>}
          </div>
        </div>
      ))}
      <dl className="order-totals">
        <div>
          <dt>Tạm tính</dt>
          <dd>{money(quote.subtotal)}</dd>
        </div>
        <div>
          <dt>Phí giao hàng</dt>
          <dd>{money(quote.shipping_fee)}</dd>
        </div>
        <div className="order-total">
          <dt>Tổng tiền</dt>
          <dd>{money(quote.total)}</dd>
        </div>
      </dl>
    </section>
  );
}
