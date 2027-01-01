import { useEffect, useRef } from "react";
import { Link } from "react-router";
import type { Promotion, WalletVoucher } from "./api";

const money = (value: number) =>
  new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(value);
const date = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Ho_Chi_Minh",
  }).format(new Date(value));
export const voucherValue = (rule: Promotion["rule"]) =>
  rule.discount_type === "FIXED"
    ? money(rule.discount_value)
    : `${rule.discount_value}%`;

export function VoucherConditions({
  voucher,
  close: onClose,
}: {
  voucher: Promotion | WalletVoucher;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);
  function close() {
    dialog.current?.close();
    onClose();
  }
  return (
    <dialog
      ref={dialog}
      className="voucher-dialog"
      onCancel={close}
      aria-labelledby="voucher-conditions-title"
    >
      <div className="voucher-dialog-head">
        <span className="eyebrow">ĐIỀU KIỆN ÁP DỤNG</span>
        <button
          autoFocus
          type="button"
          onClick={close}
          aria-label="Đóng điều kiện voucher"
        >
          ×
        </button>
      </div>
      <h2 id="voucher-conditions-title">{voucher.title}</h2>
      {!("release_id" in voucher) && <p>{voucher.description}</p>}
      <dl>
        <dt>Ưu đãi</dt>
        <dd>
          Giảm {voucherValue(voucher.rule)}
          {voucher.rule.max_discount_amount != null &&
            ` · Tối đa ${money(voucher.rule.max_discount_amount)}`}
        </dd>
        <dt>Tiền hàng đủ điều kiện tối thiểu</dt>
        <dd>{money(voucher.rule.min_spend_amount)}</dd>
        <dt>Phạm vi</dt>
        <dd>
          {voucher.scope.scope_type === "ALL"
            ? "Toàn cửa hàng"
            : (voucher.scope.items ?? []).map((item) => item.name).join(", ") ||
              "Xem sản phẩm áp dụng"}
        </dd>
        <dt>Bắt đầu</dt>
        <dd>{date(voucher.starts_at)}</dd>
        <dt>Hết hạn</dt>
        <dd>
          {date("release_id" in voucher ? voucher.expires_at : voucher.ends_at)}{" "}
          (giờ Việt Nam)
        </dd>
      </dl>
      <p>
        Mỗi đơn dùng một voucher. Chỉ giảm tiền hàng thuộc phạm vi áp dụng,
        không giảm phí vận chuyển. Giá và điều kiện được kiểm tra lại khi thanh
        toán.
      </p>
      <button className="button primary" onClick={close}>
        Đã hiểu
      </button>
    </dialog>
  );
}

export function VoucherCard({
  voucher,
  children,
  focused,
  conditions,
}: {
  voucher: Promotion | WalletVoucher;
  children: React.ReactNode;
  focused?: boolean;
  conditions: () => void;
}) {
  const expires =
    "release_id" in voucher ? voucher.expires_at : voucher.ends_at;
  const scope =
    voucher.scope.scope_type === "ALL"
      ? "Toàn cửa hàng"
      : (voucher.scope.items ?? []).map((item) => item.name).join(", ") ||
        "Sản phẩm được chọn";
  const releaseId = "release_id" in voucher ? voucher.release_id : voucher.id;
  return (
    <article
      id={`voucher-${releaseId}`}
      tabIndex={-1}
      className={`voucher-card${focused ? " voucher-card-focused" : ""}`}
      aria-label={voucher.title}
    >
      <div className="voucher-value">
        <span className="voucher-ticket-icon" aria-hidden="true">
          ✦
        </span>
        <span>GIẢM</span>
        <strong
          className={
            voucher.rule.discount_type === "FIXED" ? "voucher-cash" : undefined
          }
        >
          {voucher.rule.discount_type === "FIXED"
            ? new Intl.NumberFormat("vi-VN").format(voucher.rule.discount_value)
            : voucherValue(voucher.rule)}
        </strong>
        {voucher.rule.discount_type === "FIXED" && <small>đồng</small>}
        {voucher.rule.max_discount_amount != null && (
          <small>Tối đa {money(voucher.rule.max_discount_amount)}</small>
        )}
      </div>
      <div className="voucher-body">
        <span className="voucher-badge">
          {"release_id" in voucher && voucher.channel === "TARGETED"
            ? `Ưu đãi tặng riêng · ${voucher.voucher_code}`
            : "release_id" in voucher
              ? `Mã ví · ${voucher.voucher_code}`
              : voucher.promo_code
                ? `Mã ${voucher.promo_code}`
                : "Ưu đãi VeloAxis"}
        </span>
        <h2>{voucher.title}</h2>
        <p>
          Tiền hàng từ <strong>{money(voucher.rule.min_spend_amount)}</strong>
        </p>
        <p className="voucher-scope" title={scope}>
          {scope}
        </p>
        {!("release_id" in voucher) && (
          <div className="voucher-quota">
            <progress
              max={voucher.quota}
              value={voucher.remaining_quota}
              aria-label="Lượt còn lại"
            />
            <small>
              Còn {voucher.remaining_quota}/{voucher.quota} lượt
            </small>
          </div>
        )}
        <p className="voucher-expiry">Hết hạn {date(expires)} · giờ VN</p>
        {"starts_at" in voucher && new Date(voucher.starts_at) > new Date() && (
          <p>Áp dụng từ {date(voucher.starts_at)}</p>
        )}
        <button className="voucher-text-button" onClick={conditions}>
          Chi tiết điều kiện →
        </button>
        <div className="voucher-actions">
          {children}
          <Link to={`/products?release_id=${encodeURIComponent(releaseId)}`}>
            Xem sản phẩm áp dụng
          </Link>
        </div>
      </div>
    </article>
  );
}
