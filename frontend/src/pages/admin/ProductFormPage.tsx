import { useRef, useState, type ChangeEvent } from "react";
import { emptyProduct } from "../../features/admin/fixtures/adminData";
import { useAdminStore } from "../../features/admin/store/AdminStore";
import type { AdminImage, AdminProduct, AdminProductKind, AdminSku } from "../../features/admin/model/admin";
import { AdminIcon, formatVnd, formatDate } from "../../features/admin/components/AdminUI";
import { ProductPicture, ProductStatusBadge, formatProductRange } from "../../features/admin/components/ProductPresentation";
import { SkuPriceDialog, SkuStockDialog } from "../../features/admin/components/ProductSkuDialogs";
import { availableStock, effectiveSkuPrice, ensurePrimaryImage, productKindLabel, productSpecFields, productSummary, saleScheduleLabel, removeProductImage, validateProductDraft } from "../../features/admin/model/products";
import { taxonomySlug } from "../../features/admin/model/taxonomy";

function createSku(code: string, configuration = "Phiên bản mặc định"): AdminSku {
  return { id: crypto.randomUUID(), sku: code, color: "", size: "", configuration, price: 0, listPrice: 0, status: "ACTIVE", stockOnHand: 0, reserved: 0 };
}

function createDraft(kind: AdminProductKind): AdminProduct {
  const draft = { ...emptyProduct(), kind, warranty: kind === "BIKE" ? "24 tháng" : "12 tháng" };
  if (kind === "ACCESSORY") draft.variants = [createSku(`PK-${draft.id.slice(0, 8).toUpperCase()}-DEFAULT`)];
  return draft;
}

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Không đọc được ảnh."));
    reader.onerror = () => reject(new Error("Không đọc được ảnh."));
    reader.readAsDataURL(file);
  });
}

export function ProductEditor({ current, kind, onSave, onCancel }: {
  current?: AdminProduct; kind: AdminProductKind; onSave: (product: AdminProduct) => void; onCancel: () => void;
}) {
  const { products, categories, brands } = useAdminStore();
  const [draft, setDraft] = useState(() => current ? structuredClone(current) : createDraft(kind));
  const [customSlug, setCustomSlug] = useState(Boolean(current));
  const [showSlug, setShowSlug] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [imageErrors, setImageErrors] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [target, setTarget] = useState<{ skuId: string; action: "price" | "stock" } | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const replacing = useRef<string | null>(null);
  const category = categories.find((item) => item.id === draft.categoryId);
  const categoryOptions = categories.filter((item) => item.kind === kind && (item.active || item.id === draft.categoryId));
  const skuTarget = draft.variants.find((sku) => sku.id === target?.skuId);
  const { stock, image } = productSummary(draft);

  function update<K extends keyof AdminProduct>(key: K, value: AdminProduct[K]) {
    setDraft((old) => ({ ...old, [key]: value }));
    setErrors([]);
  }
  function updateSku(id: string, changes: Partial<AdminSku>) {
    setDraft((old) => ({ ...old, variants: old.variants.map((sku) => sku.id === id ? { ...sku, ...changes } : sku) }));
    setErrors([]);
  }
  function assignSkuImage(id: string, imageId: string) {
    setDraft((old) => ({
      ...old,
      variants: old.variants.map((sku) => sku.id === id ? { ...sku, imageId: imageId || undefined } : sku),
      images: old.images.map((item) => ({ ...item, variantIds: item.id === imageId ? [...new Set([...item.variantIds, id])] : item.variantIds.filter((value) => value !== id) })),
    }));
  }
  function addSku() {
    setDraft((old) => {
      const used = new Set([...old.variants, ...products.filter((item) => item.id !== old.id).flatMap((item) => item.variants)].map((sku) => sku.sku.toUpperCase()));
      const prefix = (old.slug || `SP-${old.id.slice(0, 8)}`).toUpperCase();
      let index = old.variants.length + 1;
      while (used.has(`${prefix}-${String(index).padStart(2, "0")}`)) index++;
      return { ...old, variants: [...old.variants, createSku(`${prefix}-${String(index).padStart(2, "0")}`, old.variants.length ? `Phiên bản ${index}` : "Phiên bản mặc định")] };
    });
    setErrors([]);
  }
  function removeSku(sku: AdminSku) {
    if (sku.reserved > 0 || !window.confirm(`Bỏ SKU ${sku.sku} khỏi biểu mẫu?`)) return;
    setDraft((old) => ({
      ...old, variants: old.variants.filter((item) => item.id !== sku.id),
      images: old.images.map((item) => ({ ...item, variantIds: item.variantIds.filter((id) => id !== sku.id) })),
    }));
    setErrors([]);
  }
  function pickImages(id: string | null = null) {
    replacing.current = id;
    setImageErrors([]);
    if (fileInput.current) { fileInput.current.value = ""; fileInput.current.click(); }
  }
  async function chooseImages(event: ChangeEvent<HTMLInputElement>) {
    const replaceId = replacing.current;
    replacing.current = null;
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    setUploading(true);
    const failures: string[] = [];
    const images: AdminImage[] = [];
    for (const file of replaceId ? files.slice(0, 1) : files) {
      if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
        failures.push(`${file.name}: cần tệp ảnh không vượt quá 5 MB.`);
        continue;
      }
      try {
        images.push({ id: crypto.randomUUID(), src: await readImage(file), alt: `${draft.name || "Sản phẩm"} – ${file.name}`, isPrimary: false, variantIds: [] });
      } catch { failures.push(`Không thể đọc ${file.name}. Ảnh cũ được giữ nguyên.`); }
    }
    if (images.length) setDraft((old) => ({ ...old, images: replaceId
      ? old.images.map((item) => item.id === replaceId ? { ...item, src: images[0].src, alt: images[0].alt } : item)
      : ensurePrimaryImage([...old.images, ...images]) }));
    setUploading(false);
    setImageErrors(failures);
    setErrors([]);
  }
  function updateImage(id: string, changes: Partial<AdminImage>) {
    setDraft((old) => ({ ...old, images: old.images.map((item) => item.id === id ? { ...item, ...changes } : changes.isPrimary ? { ...item, isPrimary: false } : item) }));
  }
  function moveImage(id: string, direction: number) {
    setDraft((old) => {
      const images = [...old.images];
      const index = images.findIndex((item) => item.id === id);
      const next = index + direction;
      if (index < 0 || next < 0 || next >= images.length) return old;
      [images[index], images[next]] = [images[next], images[index]];
      return { ...old, images };
    });
  }
  function save(publish: boolean) {
    const next = { ...draft, name: draft.name.trim(), slug: draft.slug.trim() || taxonomySlug(draft.name),
      variants: draft.variants.map((sku) => ({ ...sku, sku: sku.sku.trim() })),
      status: publish ? "ACTIVE" as const : draft.status,
    };
    const invalid = validateProductDraft(next, products, categories, next.status === "ACTIVE");
    if (next.year !== null && (!Number.isSafeInteger(next.year) || next.year < 1900 || next.year > 2100)) invalid.push("Năm sản xuất phải nằm trong khoảng 1900–2100.");
    if (invalid.length) {
      setErrors(invalid);
      if (invalid.some((error) => error.includes("Đường dẫn") || error.includes("đường dẫn"))) setShowSlug(true);
      requestAnimationFrame(() => document.getElementById("product-validation")?.scrollIntoView({ block: "nearest" }));
      return;
    }
    if (publish && !window.confirm(`Xuất bản “${next.name}” trong dữ liệu mẫu?`)) return;
    onSave(next);
  }
  const actions = <div className="admin-product-actions">
    <button className="admin-button" disabled={uploading} onClick={() => { if (window.confirm("Hủy các thay đổi chưa lưu?")) onCancel(); }}>Hủy</button>
    <button className={draft.status === "ACTIVE" || draft.status === "DISCONTINUED" ? "admin-button primary" : "admin-button"} disabled={uploading} onClick={() => save(false)}>{current ? "Lưu thay đổi" : "Lưu nháp"}</button>
    {(draft.status === "DRAFT" || draft.status === "HIDDEN") && <button className="admin-button primary" disabled={uploading} onClick={() => save(true)}>Xuất bản</button>}
  </div>;
  return <div className="admin-product-stack">
    <section className="admin-card admin-product-editor-summary">
      <div className="admin-product-heading">
        <div><small>{productKindLabel(kind)} · {current ? "Chỉnh sửa" : "Thêm mới"}</small><h2>{draft.name || (kind === "BIKE" ? "Thêm xe đạp" : "Thêm phụ kiện")}</h2><ProductStatusBadge status={draft.status} /></div>
        {actions}
      </div>
      <div className="admin-product-summary-strip"><ProductPicture src={image?.src} alt={image?.alt || "Ảnh sản phẩm"} /><div><small>Khoảng giá</small><strong>{formatProductRange(draft)}</strong></div><div><small>Khả dụng</small><strong>{stock}</strong></div><div><small>SKU</small><strong>{draft.variants.length}</strong></div></div>
    </section>
    {errors.length > 0 && <div id="product-validation" className="admin-product-validation" role="alert"><strong>Chưa thể lưu sản phẩm</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
    <section className="admin-card">
      <div className="admin-product-section-title"><h3>Thông tin chung</h3><p>Thông tin nhận diện, danh mục và mô tả sản phẩm.</p></div>
      <div className="admin-form-grid">
        <label className="admin-field full"><span>Tên sản phẩm *</span><input value={draft.name} onChange={(event) => { const name = event.target.value; setDraft((old) => ({ ...old, name, slug: customSlug ? old.slug : taxonomySlug(name) })); setErrors([]); }} /></label>
        <label className="admin-field"><span>Danh mục *</span><select value={draft.categoryId} onChange={(event) => update("categoryId", event.target.value)}><option value="">Chọn danh mục</option>{categoryOptions.map((item) => <option key={item.id} value={item.id}>{item.name}{!item.active ? " (đang ẩn)" : ""}</option>)}</select></label>
        <label className="admin-field"><span>Thương hiệu</span><select value={draft.brandId ?? ""} onChange={(event) => update("brandId", event.target.value || null)}><option value="">Không gán thương hiệu</option>{brands.filter((item) => item.active || item.id === draft.brandId).map((item) => <option key={item.id} value={item.id}>{item.name}{!item.active ? " (đang ẩn)" : ""}</option>)}</select></label>
        <label className="admin-field"><span>Model</span><input value={draft.model} onChange={(event) => update("model", event.target.value)} /></label>
        <label className="admin-field"><span>Năm sản xuất</span><input type="number" min={1900} max={2100} value={draft.year ?? ""} onChange={(event) => update("year", event.target.value === "" ? null : Number(event.target.value))} /></label>
        <label className="admin-field full"><span>Bảo hành</span><input value={draft.warranty} onChange={(event) => update("warranty", event.target.value)} /></label>
        <label className="admin-field full"><span>Mô tả ngắn</span><textarea value={draft.shortDescription} onChange={(event) => update("shortDescription", event.target.value)} /></label>
        <label className="admin-field full"><span>Mô tả chi tiết *</span><textarea rows={5} value={draft.description} onChange={(event) => update("description", event.target.value)} /></label>
      </div>
      <div className="admin-product-options"><button className="admin-text-link" onClick={() => setShowSlug(!showSlug)} aria-expanded={showSlug}><AdminIcon name="down" size={15} /> Tùy chọn đường dẫn</button>
        {showSlug && <label className="admin-field"><span>Đường dẫn (slug)</span><input value={draft.slug} onChange={(event) => { setCustomSlug(true); update("slug", event.target.value); }} /><small>Dùng chữ thường, chữ số và dấu gạch ngang; mặc định tự sinh theo tên khi tạo mới.</small><button className="admin-button small" onClick={() => { setCustomSlug(false); update("slug", taxonomySlug(draft.name)); }}>Tạo lại từ tên</button></label>}
      </div>
    </section>
    <section className="admin-card">
      <div className="admin-product-section-title"><h3>Thông số kỹ thuật · {productKindLabel(kind)}</h3><p>Điền các thông số phù hợp với sản phẩm.</p></div>
      <div className="admin-form-grid">{productSpecFields(kind, category?.name, draft.specs).map((field) => <label className="admin-field" key={field}><span>{field}</span><input value={draft.specs[field] ?? ""} onChange={(event) => update("specs", { ...draft.specs, [field]: event.target.value })} /></label>)}</div>
    </section>
    <section className="admin-card">
      <div className="admin-product-heading"><div className="admin-product-section-title"><h3>Hình ảnh</h3><p>Chọn ảnh bìa và ảnh gallery, tối đa 5 MB mỗi tệp.</p></div><button className="admin-button" disabled={uploading} onClick={() => pickImages()}><AdminIcon name="plus" size={15} /> Thêm ảnh</button></div>
      <input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={chooseImages} />
      {uploading && <p role="status">Đang đọc ảnh...</p>}
      {imageErrors.length > 0 && <ul className="admin-product-validation" role="alert">{imageErrors.map((error) => <li key={error}>{error}</li>)}</ul>}
      {!draft.images.length && <button className="admin-upload-empty" disabled={uploading} onClick={() => pickImages()}><AdminIcon name="plus" /> Chọn ảnh sản phẩm</button>}
      <div className="admin-image-grid">{draft.images.map((item, index) => <div className="admin-image-card" key={item.id}>
        <ProductPicture src={item.src} alt={item.alt} className="admin-edit-photo" />
        <div className="admin-image-card-body">
          <label className="admin-field"><span>Mô tả ảnh</span><input value={item.alt} onChange={(event) => updateImage(item.id, { alt: event.target.value })} /></label>
          <label className="admin-check"><input type="radio" checked={item.isPrimary} name="primary-product-photo" onChange={() => updateImage(item.id, { isPrimary: true })} /> Ảnh bìa</label>
          <label className="admin-field"><span>Gắn ảnh gallery với SKU</span><select multiple value={item.variantIds} onChange={(event) => updateImage(item.id, { variantIds: Array.from(event.target.selectedOptions, (option) => option.value) })}>{draft.variants.map((sku) => <option key={sku.id} value={sku.id}>{sku.sku}</option>)}</select></label>
          <div className="admin-product-actions"><button className="admin-button small" disabled={uploading || index === 0} onClick={() => moveImage(item.id, -1)}>Lên</button><button className="admin-button small" disabled={uploading || index === draft.images.length - 1} onClick={() => moveImage(item.id, 1)}>Xuống</button><button className="admin-button small" disabled={uploading} onClick={() => pickImages(item.id)}>Thay ảnh</button><button className="admin-button small danger-outline" disabled={uploading} onClick={() => setDraft((old) => removeProductImage(old, item.id))}>Xóa</button></div>
        </div>
      </div>)}</div>
    </section>
    <section className="admin-card">
      <div className="admin-product-heading"><div className="admin-product-section-title"><h3>Biến thể, Giá &amp; Tồn kho</h3><p>Mỗi SKU có mã, cấu hình, giá và tồn kho riêng.</p></div><button className="admin-button" onClick={addSku}><AdminIcon name="plus" size={15} /> Thêm SKU</button></div>
      {!draft.variants.length && <p className="admin-product-muted">Chưa có biến thể. Thêm SKU trước khi xuất bản.</p>}
      <div className="admin-sku-editor-list">{draft.variants.map((sku) => <article className="admin-sku-editor" key={sku.id}>
        <div className="admin-product-heading"><strong>{sku.sku || "SKU mới"}</strong><button className="admin-button small danger-outline" disabled={sku.reserved > 0} title={sku.reserved > 0 ? "SKU có tồn đang giữ" : undefined} onClick={() => removeSku(sku)}>Bỏ SKU</button></div>
        <div className="admin-form-grid">
          <label className="admin-field"><span>Mã SKU *</span><input value={sku.sku} onChange={(event) => updateSku(sku.id, { sku: event.target.value })} /></label>
          <label className="admin-field"><span>Trạng thái</span><select value={sku.status} onChange={(event) => { const status = event.target.value as AdminSku["status"]; if (status !== "HIDDEN" || window.confirm(`Ẩn SKU ${sku.sku} khi lưu sản phẩm?`)) updateSku(sku.id, { status }); }}><option value="ACTIVE">Đang bán</option><option value="HIDDEN">Đang ẩn</option></select></label>
          <label className="admin-field"><span>Màu sắc</span><input value={sku.color} onChange={(event) => updateSku(sku.id, { color: event.target.value })} /></label>
          <label className="admin-field"><span>Cỡ</span><input value={sku.size} onChange={(event) => updateSku(sku.id, { size: event.target.value })} /></label>
          <label className="admin-field"><span>Cấu hình</span><input value={sku.configuration} onChange={(event) => updateSku(sku.id, { configuration: event.target.value })} /></label>
          <label className="admin-field"><span>Ảnh SKU</span><select value={sku.imageId ?? ""} onChange={(event) => assignSkuImage(sku.id, event.target.value)}><option value="">Dùng ảnh bìa</option>{draft.images.map((item, index) => <option key={item.id} value={item.id}>{item.alt || `Ảnh ${index + 1}`}</option>)}</select></label>
        </div>
        <div className="admin-product-sku-metrics"><div><small>Giá niêm yết</small><strong>{formatVnd(sku.listPrice)}</strong></div><div><small>Giá giảm</small><strong>{sku.salePrice === undefined ? "—" : formatVnd(sku.salePrice)}</strong></div><div><small>Giá áp dụng</small><strong>{formatVnd(effectiveSkuPrice(sku))}</strong></div></div>
        <p className="admin-product-muted">{saleScheduleLabel(sku)}{sku.saleStart && sku.saleEnd && <> · {formatDate(sku.saleStart)} – {formatDate(sku.saleEnd)}</>}</p>
        <div className="admin-stock-current"><div><small>Tồn thực</small><strong>{sku.stockOnHand}</strong></div><div><small>Đang giữ</small><strong>{sku.reserved}</strong></div><div><small>Khả dụng</small><strong>{availableStock(sku)}</strong></div></div>
        <div className="admin-product-actions"><button className="admin-button small" onClick={() => setTarget({ skuId: sku.id, action: "price" })}>Chỉnh giá</button><button className="admin-button small" onClick={() => setTarget({ skuId: sku.id, action: "stock" })}>Điều chỉnh tồn</button></div>
      </article>)}</div>
    </section>
    <div className="admin-card admin-product-editor-bottom">{actions}</div>
    {skuTarget && target?.action === "price" && <SkuPriceDialog key={skuTarget.id} sku={skuTarget} productName={draft.name || "Sản phẩm mới"} onClose={() => setTarget(null)} onSave={(listPrice, salePrice, saleStart, saleEnd) => { updateSku(skuTarget.id, { listPrice, price: salePrice ?? listPrice, salePrice, saleStart, saleEnd }); setTarget(null); }} />}
    {skuTarget && target?.action === "stock" && <SkuStockDialog key={skuTarget.id} sku={skuTarget} productName={draft.name || "Sản phẩm mới"} onClose={() => setTarget(null)} onSave={(direction, quantity, reason, next) => { updateSku(skuTarget.id, { stockOnHand: next, stockMovements: [...(skuTarget.stockMovements ?? []), { id: crypto.randomUUID(), createdAt: new Date().toISOString(), direction, quantity, reason, stockAfter: next }] }); setTarget(null); }} />}
  </div>;
}
