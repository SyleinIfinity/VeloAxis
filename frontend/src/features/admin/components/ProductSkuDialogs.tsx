import { useState, type FormEvent } from "react";
import { AdminIcon, Modal, formatVnd } from "./AdminUI";
import { availableStock, effectiveSkuPrice, fromVietnamDateTimeInput, skuPriceError, stockAdjustment, vietnamDateTimeInput } from "../model/products";
import type { AdminSku } from "../model/admin";

export function SkuPriceDialog({ sku, productName, onClose, onSave }: {
  sku: AdminSku; productName: string; onClose: () => void;
  onSave: (price: number, sale?: number, start?: string, end?: string) => void;
}) {
  const [price, setPrice] = useState(String(sku.listPrice));
  const [sale, setSale] = useState(sku.salePrice === undefined ? "" : String(sku.salePrice));
  const [scheduled, setScheduled] = useState(Boolean(sku.saleStart || sku.saleEnd));
  const [start, setStart] = useState(vietnamDateTimeInput(sku.saleStart));
  const [end, setEnd] = useState(vietnamDateTimeInput(sku.saleEnd));
  const [error, setError] = useState("");
  const listPrice = Number(price);
  const salePrice = sale === "" ? undefined : Number(sale);
  const saleStart = scheduled ? fromVietnamDateTimeInput(start) : undefined;
  const saleEnd = scheduled ? fromVietnamDateTimeInput(end) : undefined;
  function submit(event: FormEvent) {
    event.preventDefault();
    const invalid = scheduled && (!saleStart || !saleEnd || salePrice === undefined)
      ? "Cần nhập giá giảm và đủ hai mốc thời gian." : skuPriceError(listPrice, salePrice, saleStart, saleEnd);
    if (invalid) { setError(invalid); return; }
    onSave(listPrice, salePrice, saleStart, saleEnd);
  }
  return <Modal title="Chỉnh giá SKU" onClose={onClose}>
    <form className="admin-form" onSubmit={submit}>
      <div className="admin-selected-sku"><strong>{productName}</strong><span>{sku.sku} · {sku.configuration || [sku.color, sku.size].filter(Boolean).join(" / ") || "Mặc định"}</span></div>
      <label className="admin-field full"><span>Giá niêm yết (VND) *</span><input required type="number" min={1} step={1} value={price} onChange={(event) => setPrice(event.target.value)} /></label>
      <label className="admin-field full"><span>Giá giảm (VND)</span><input type="number" min={1} step={1} value={sale} onChange={(event) => { setSale(event.target.value); if (!event.target.value) setScheduled(false); }} /></label>
      <label className="admin-check"><input type="checkbox" checked={scheduled} disabled={sale === ""} onChange={(event) => setScheduled(event.target.checked)} /> Đặt lịch giảm giá</label>
      {scheduled && <>
        <label className="admin-field"><span>Bắt đầu (giờ Việt Nam)</span><input required type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} /></label>
        <label className="admin-field"><span>Kết thúc (giờ Việt Nam)</span><input required type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} /></label>
      </>}
      <div className="admin-stock-preview full"><span>Giá đang áp dụng <strong>{formatVnd(effectiveSkuPrice(sku))}</strong></span><span>Giá dự kiến <strong>{Number.isSafeInteger(listPrice) && listPrice > 0 ? formatVnd(effectiveSkuPrice({ ...sku, listPrice, salePrice, saleStart, saleEnd })) : "—"}</strong></span></div>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-modal-actions"><button type="button" className="admin-button" onClick={onClose}>Hủy</button><button className="admin-button primary" type="submit">Lưu giá</button></div>
    </form>
  </Modal>;
}

export function SkuStockDialog({ sku, productName, onClose, onSave }: {
  sku: AdminSku; productName: string; onClose: () => void;
  onSave: (direction: "INCREASE" | "DECREASE", quantity: number, reason: string, next: number) => void;
}) {
  const [direction, setDirection] = useState<"INCREASE" | "DECREASE">("INCREASE");
  const [quantity, setQuantity] = useState("1");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const result = stockAdjustment(sku, direction, Number(quantity), reason);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (result.error) { setError(result.error); return; }
    onSave(direction, Number(quantity), reason.trim(), result.next);
  }
  return <Modal title="Điều chỉnh tồn kho" onClose={onClose}>
    <form className="admin-form" onSubmit={submit}>
      <div className="admin-selected-sku"><strong>{productName}</strong><span>{sku.sku}</span></div>
      <div className="admin-stock-current"><div><small>Tồn thực</small><strong>{sku.stockOnHand}</strong></div><div><small>Đang giữ</small><strong>{sku.reserved}</strong></div><div><small>Khả dụng</small><strong>{availableStock(sku)}</strong></div></div>
      <label className="admin-field full"><span>Loại điều chỉnh</span><select value={direction} onChange={(event) => setDirection(event.target.value as "INCREASE" | "DECREASE")}><option value="INCREASE">Tăng tồn</option><option value="DECREASE">Giảm tồn</option></select></label>
      <label className="admin-field full"><span>Số lượng *</span><input required type="number" min={1} step={1} value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
      <label className="admin-field full"><span>Lý do *</span><input required value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ví dụ: Nhập hàng" /></label>
      <div className="admin-stock-preview full"><span>Tồn thực dự kiến <strong>{Number.isFinite(result.next) ? result.next : "—"}</strong></span><span>Khả dụng dự kiến <strong>{Number.isFinite(result.available) ? result.available : "—"}</strong></span></div>
      <p className="admin-field-hint full"><AdminIcon name="info" size={13} /> Không thể giảm tồn thực xuống dưới số lượng đang giữ.</p>
      {error && <p className="admin-form-error" role="alert">{error}</p>}
      <div className="admin-modal-actions"><button type="button" className="admin-button" onClick={onClose}>Hủy</button><button className="admin-button primary" type="submit">Xác nhận điều chỉnh</button></div>
    </form>
  </Modal>;
}
