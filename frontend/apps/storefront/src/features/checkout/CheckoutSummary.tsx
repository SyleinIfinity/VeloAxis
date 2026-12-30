import type { ReactNode } from "react";
import { ProductImage } from "../../shared/ui/ProductCard";
import { money } from "@veloaxis/domain/catalog";
import { OrderTotals } from "./OrderTotals";
import type { Quote } from "@veloaxis/domain/order-model";

export function CheckoutSummary({
  quote,
  previous,
  children,
}: {
  quote: Quote;
  previous?: Quote;
  children?: ReactNode;
}) {
  const difference = previous ? quote.total - previous.total : 0;
  return (
    <section
      className="shop-card checkout-summary"
      aria-labelledby="summary-title"
    >
      <h2 id="summary-title">Đơn hàng của bạn</h2>
      <ul>
        {quote.items.map((line) => {
          // Ghép theo variant_id: báo giá mới có thể trả dòng theo thứ tự khác.
          const before = previous?.items.find(
            (item) => item.variant_id === line.variant_id,
          );
          return (
          <li key={line.variant_id}>
            <ProductImage src={line.image} alt={line.product_name} />
            <div>
              <strong>{line.product_name}</strong>
              <span>
                {[line.color, line.size].filter(Boolean).join(" · ")} ×{" "}
                {line.quantity}
              </span>
            </div>
            <div className="line-price">
              {before && before.unit_price !== line.unit_price && (
                <del>{money(before.unit_price * line.quantity)}</del>
              )}
              {money(line.line_total)}
            </div>
          </li>
          );
        })}
      </ul>
      <dl>
        <OrderTotals quote={quote} totalClass="summary-total" totalLabel="Tổng thanh toán" />
        {difference !== 0 && previous && (
          <div>
            <dt>So với giá trước ({money(previous.total)})</dt>
            <dd>
              {difference > 0 ? "Tăng" : "Giảm"} {money(Math.abs(difference))}
            </dd>
          </div>
        )}
      </dl>
      {children}
    </section>
  );
}
