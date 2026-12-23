import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { emptyProduct } from "../../features/admin/fixtures/adminData";
import { useAdminStore, availableStock, effectiveSkuPrice } from "../../features/admin/store/AdminStore";
import type { AdminImage, AdminProduct, AdminSku, AdminProductKind } from "../../features/admin/model/admin";
import { AdminIcon, formatVnd, Modal, PageHeader, StatusBadge } from "../../features/admin/components/AdminUI";

const tabs = ["Thông tin chung", "Thông số", "Hình ảnh", "SKU và giá", "Tồn kho"];
const bikeSpecs = ["Khung", "Phuộc", "Phanh", "Bộ truyền động", "Số tốc độ", "Bánh xe", "Lốp", "Trọng lượng"];
const accessorySpecs = ["Vòng đầu (cm)", "Độ sáng (lm)", "Chiều dài khóa (cm)", "Dung tích (ml)", "Chất liệu", "Khối lượng (g)"];
const slugify = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const makeDefaultSku = (slug: string): AdminSku => ({ id: crypto.randomUUID(), sku: `${slug || "phu-kien"}-default`.toUpperCase(), color: "", size: "", configuration: "Phiên bản mặc định", price: 0, listPrice: 0, status: "ACTIVE", stockOnHand: 0, reserved: 0 });

function cloneProduct(product: AdminProduct): AdminProduct {
  return JSON.parse(JSON.stringify(product)) as AdminProduct;
}

export function ProductFormPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const requestedTab = searchParams.get("tab") === "stock" ? 4 : 0;
  const requestedSkuId = searchParams.get("sku");
  const { products, categories, brands, saveProduct } = useAdminStore();
  const current = id ? products.find((item) => item.id === id) : undefined;
  const [draft, setDraft] = useState<AdminProduct>(() => current ? cloneProduct(current) : emptyProduct());
  const [tab, setTab] = useState(requestedTab);
  const [errors, setErrors] = useState<string[]>([]);
  const [savedMessage, setSavedMessage] = useState("");
  const [imageError, setImageError] = useState("");
  const [replaceImageId, setReplaceImageId] = useState<string | null>(null);
  const [stockTarget, setStockTarget] = useState<AdminSku | null>(null);
  const [stockDirection, setStockDirection] = useState<"INCREASE" | "DECREASE">("INCREASE");
  const [stockQuantity, setStockQuantity] = useState("1");
  const [stockReason, setStockReason] = useState("");
  const [stockError, setStockError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const isNew = !id;
  const availableCategories = categories.filter((item) => item.kind === draft.kind && item.active);

  useEffect(() => {
    const currentProduct = id ? products.find((item) => item.id === id) : undefined;
    if (currentProduct) setDraft(cloneProduct(currentProduct));
    else if (!id) setDraft(emptyProduct());
    setErrors([]); setTab(requestedTab);
  }, [id, products, requestedTab]);

  if (id && !current) return <div className="admin-empty"><h2>Không tìm thấy sản phẩm</h2><p>Sản phẩm không tồn tại trong dữ liệu mẫu hiện tại.</p><Link to="/admin/products" className="admin-button primary">Quay lại danh sách</Link></div>;

  function update<K extends keyof AdminProduct>(key: K, value: AdminProduct[K]) {
    setDraft((old) => ({ ...old, [key]: value }));
    setErrors([]); setSavedMessage("");
  }
  function setKind(kind: AdminProductKind) {
    setDraft((old) => ({
      ...old,
      kind,
      categoryId: "",
      warranty: kind === "BIKE" ? "24 tháng" : "12 tháng",
      variants: kind === "ACCESSORY" && old.variants.length === 0 ? [makeDefaultSku(old.slug)] : old.variants,
    }));
    setErrors([]);
  }
  function validateSkus(): string[] {
    const messages: string[] = [];
    const skuNames = draft.variants.map((sku) => sku.sku.trim().toLowerCase());
    if (skuNames.some((value) => !value)) messages.push("Mỗi SKU phải có mã riêng.");
    if (new Set(skuNames).size !== skuNames.length) messages.push("Mã SKU bị trùng trong sản phẩm.");
    const usedElsewhere = products.filter((product) => product.id !== draft.id).flatMap((product) => product.variants.map((sku) => sku.sku.trim().toLowerCase()));
    if (skuNames.some((sku) => sku && usedElsewhere.includes(sku))) messages.push("Mã SKU đã được sử dụng ở sản phẩm khác.");
    const configurations = draft.variants.map((sku) => `${sku.color.trim().toLowerCase()}|${sku.size.trim().toLowerCase()}|${sku.configuration.trim().toLowerCase()}`);
    if (new Set(configurations).size !== configurations.length) messages.push("Có tổ hợp màu, cỡ hoặc cấu hình bị trùng.");
    if (draft.variants.some((sku) => !Number.isSafeInteger(sku.price) || sku.price < 0 || !Number.isSafeInteger(sku.listPrice) || sku.listPrice < 0)) messages.push("Giá SKU phải là số nguyên VND không âm.");
    if (draft.variants.some((sku) => sku.salePrice !== undefined && (sku.salePrice <= 0 || sku.salePrice >= sku.listPrice))) messages.push("Giá giảm phải lớn hơn 0 và thấp hơn giá niêm yết.");
    if (draft.variants.some((sku) => Boolean(sku.saleStart) !== Boolean(sku.saleEnd) || (sku.saleStart && sku.saleEnd && Date.parse(sku.saleStart) >= Date.parse(sku.saleEnd)) || ((sku.saleStart || sku.saleEnd) && !sku.salePrice))) messages.push("Lịch giảm giá cần có giá giảm, đủ hai mốc và thời điểm bắt đầu phải trước kết thúc.");
    if (draft.variants.some((sku) => !Number.isSafeInteger(sku.stockOnHand) || !Number.isSafeInteger(sku.reserved) || sku.stockOnHand < 0 || sku.reserved < 0 || sku.stockOnHand < sku.reserved)) messages.push("Tồn thực phải là số nguyên không âm và không thấp hơn lượng đang giữ.");
    return messages;
  }
  function saveDraft() {
    const skuErrors = validateSkus();
    if (skuErrors.length) { setErrors(skuErrors); setTab(3); return; }
    const name = draft.name.trim();
    const slug = draft.slug.trim() || slugify(name);
    if (slug && products.some((item) => item.id !== draft.id && item.slug === slug)) { setErrors(["Slug sản phẩm đã được sử dụng."]); setTab(0); return; }
    saveProduct({ ...draft, name, slug, status: draft.status });
    setSavedMessage("Đã lưu dữ liệu mẫu trong phiên hiện tại.");
    navigate("/admin/products");
  }
  function publish() {
    const missing: string[] = [];
    const firstTab: Record<string, number> = { "Tên sản phẩm": 0, "Loại sản phẩm": 0, "Danh mục": 0, "Mô tả": 0, "Ảnh hợp lệ": 2, "SKU đang bán": 3, "Giá SKU": 3, "Tồn kho SKU": 4 };
    if (!draft.name.trim()) missing.push("Tên sản phẩm");
    if (!draft.kind) missing.push("Loại sản phẩm");
    if (!draft.categoryId || !availableCategories.some((item) => item.id === draft.categoryId)) missing.push("Danh mục");
    if (!draft.description.trim()) missing.push("Mô tả");
    if (!draft.images.some((image) => image.src && image.alt.trim())) missing.push("Ảnh hợp lệ");
    const active = draft.variants.filter((sku) => sku.status === "ACTIVE");
    if (active.length === 0) missing.push("SKU đang bán");
    const validSellableSku = active.some((sku) => Number.isSafeInteger(sku.listPrice) && sku.listPrice > 0 && (!sku.salePrice || (sku.salePrice > 0 && sku.salePrice < sku.listPrice)) && (!sku.saleStart && !sku.saleEnd || Boolean(sku.saleStart && sku.saleEnd && Date.parse(sku.saleStart) < Date.parse(sku.saleEnd))) && Number.isSafeInteger(sku.stockOnHand) && Number.isSafeInteger(sku.reserved) && sku.stockOnHand >= sku.reserved && sku.reserved >= 0);
    if (!validSellableSku) { missing.push("Giá SKU"); missing.push("Tồn kho SKU"); }
    const skuErrors = validateSkus();
    const allErrors = [...missing.map((item) => `Cần bổ sung: ${item}.`), ...skuErrors];
    if (allErrors.length) {
      setErrors(allErrors);
      const first = missing[0];
      if (first) setTab(firstTab[first] ?? 0);
      else setTab(3);
      return;
    }
    const slug = draft.slug.trim() || slugify(draft.name);
    if (products.some((item) => item.id !== draft.id && item.slug === slug)) { setErrors(["Slug sản phẩm đã được sử dụng."]); setTab(0); return; }
    if (!window.confirm(`Xuất bản sản phẩm “${draft.name}” lên trạng thái đang bán trong dữ liệu mẫu?`)) return;
    saveProduct({ ...draft, slug, status: "ACTIVE" });
    navigate("/admin/products");
  }
  function updateSku(skuId: string, changes: Partial<AdminSku>) {
    setDraft((old) => ({ ...old, variants: old.variants.map((sku) => sku.id === skuId ? { ...sku, ...changes } : sku) }));
    setErrors([]);
  }
  function addSku() {
    const number = draft.variants.length + 1;
    const sku = draft.variants.length === 0
      ? { ...makeDefaultSku(draft.slug), sku: `${(draft.slug || "SAN-PHAM").toUpperCase()}-DEFAULT` }
      : { ...makeDefaultSku(draft.slug), sku: `${(draft.slug || "SAN-PHAM").toUpperCase()}-${String(number).padStart(2, "0")}`, configuration: "Phiên bản mới" };
    setDraft((old) => ({ ...old, variants: [...old.variants, sku] }));
    setErrors([]);
  }
  function removeSku(skuId: string) {
    setDraft((old) => ({ ...old, variants: old.variants.filter((sku) => sku.id !== skuId), images: old.images.map((image) => ({ ...image, variantIds: image.variantIds.filter((variantId) => variantId !== skuId) })) }));
  }
  function fileToDataUrl(file: File) {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Không đọc được ảnh."));
      reader.onerror = () => reject(new Error("Không đọc được ảnh."));
      reader.readAsDataURL(file);
    });
  }
  async function chooseImages(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;
    const next: AdminImage[] = [];
    for (const file of files) {
      if (!file.type.startsWith("image/")) { setImageError(`Tệp ${file.name} không phải hình ảnh. Ảnh hiện tại được giữ nguyên.`); continue; }
      if (file.size > 5 * 1024 * 1024) { setImageError(`Ảnh ${file.name} vượt quá 5 MB. Ảnh hiện tại được giữ nguyên.`); continue; }
      try {
        const src = await fileToDataUrl(file);
        if (replaceImageId) {
          setDraft((old) => ({ ...old, images: old.images.map((image) => image.id === replaceImageId ? { ...image, src, alt: `${draft.name || "Sản phẩm"} – ${file.name}` } : image) }));
          setReplaceImageId(null);
          setImageError("");
          break;
        }
        next.push({ id: crypto.randomUUID(), src, alt: `${draft.name || "Sản phẩm"} – ${file.name}`, isPrimary: draft.images.length === 0 && next.length === 0, variantIds: [] });
      } catch { setImageError(`Không thể đọc ${file.name}. Ảnh hiện tại được giữ nguyên.`); }
    }
    if (next.length) {
      setDraft((old) => ({ ...old, images: [...old.images, ...next].map((image, index) => ({ ...image, isPrimary: old.images.some((item) => item.isPrimary) ? image.isPrimary : index === 0 })) }));
      setImageError("");
    }
    event.target.value = "";
  }
  function updateImage(imageId: string, changes: Partial<AdminImage>) {
    setDraft((old) => ({ ...old, images: old.images.map((image) => image.id === imageId ? { ...image, ...changes } : changes.isPrimary ? { ...image, isPrimary: false } : image) }));
  }
  function moveImage(imageId: string, direction: -1 | 1) {
    setDraft((old) => { const index = old.images.findIndex((image) => image.id === imageId); const next = index + direction; if (index < 0 || next < 0 || next >= old.images.length) return old; const images = [...old.images]; [images[index], images[next]] = [images[next], images[index]]; return { ...old, images }; });
  }
  function removeImage(imageId: string) {
    setDraft((old) => { const images = old.images.filter((image) => image.id !== imageId); if (images.length && !images.some((image) => image.isPrimary)) images[0] = { ...images[0], isPrimary: true }; return { ...old, images }; });
  }

  const stockNextOnHand = stockTarget ? stockTarget.stockOnHand + (stockDirection === "INCREASE" ? Number(stockQuantity) : -Number(stockQuantity)) : 0;
  function submitStock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(stockQuantity);
    if (!stockTarget) return;
    if (!Number.isSafeInteger(amount) || amount < 1) { setStockError("Số lượng phải là số nguyên dương."); return; }
    if (!stockReason.trim()) { setStockError("Vui lòng nhập lý do điều chỉnh."); return; }
    if (stockNextOnHand < stockTarget.reserved) { setStockError("Không thể giảm tồn thực xuống dưới số lượng đang giữ."); return; }
    updateSku(stockTarget.id, {
      stockOnHand: stockNextOnHand,
      stockMovements: [...(stockTarget.stockMovements ?? []), { id: crypto.randomUUID(), createdAt: new Date().toISOString(), direction: stockDirection, quantity: amount, reason: stockReason.trim(), stockAfter: stockNextOnHand }],
    });
    setStockTarget(null); setStockError("");
  }

  const title = isNew ? "Thêm sản phẩm" : `Chỉnh sửa: ${current?.name ?? draft.name}`;
  return <>
    <PageHeader eyebrow="SẢN PHẨM / BIỂU MẪU" title={title} description={draft.status === "DRAFT" ? "Hoàn thiện thông tin và lưu nháp trước khi xuất bản." : "Cập nhật thông tin, phiên bản và tồn kho sản phẩm."} action={<Link className="admin-button" to="/admin/products"><AdminIcon name="back" size={16} /> Danh sách</Link>} />
    <div className="admin-product-form-actions"><div><span className="admin-form-status-label">Trạng thái hiện tại</span><StatusBadge value={draft.status} /></div><div className="admin-form-action-buttons"><button className="admin-button" onClick={saveDraft}>{draft.status === "ACTIVE" ? "Lưu thay đổi" : "Lưu nháp"}</button><button className="admin-button primary" onClick={publish}>Xuất bản</button></div></div>
    {errors.length > 0 && <div className="admin-validation-summary" role="alert"><div><AdminIcon name="alert" /><strong>Chưa thể xuất bản sản phẩm</strong></div><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul><button onClick={() => setErrors([])} aria-label="Đóng thông báo"><AdminIcon name="close" size={15} /></button></div>}
    {savedMessage && <div className="admin-callout success"><AdminIcon name="check" /> {savedMessage}</div>}
    <div className="admin-product-editor"><nav className="admin-product-tabs" aria-label="Các phần thông tin sản phẩm">{tabs.map((label, index) => <button key={label} className={tab === index ? "active" : ""} onClick={() => setTab(index)}><span>{String(index + 1).padStart(2, "0")}</span>{label}{errors.length > 0 && ((index === 0 && errors.some((error) => error.includes("Tên") || error.includes("Danh mục") || error.includes("Mô tả"))) || (index === 2 && errors.some((error) => error.includes("Ảnh"))) || (index >= 3 && errors.some((error) => error.includes("SKU") || error.includes("Giá") || error.includes("Tồn")))) && <i />}</button>)}</nav>
      <div className="admin-product-tab-content">
        {tab === 0 && <section className="admin-form-section"><div className="admin-section-heading"><div><h2>Thông tin chung</h2><p>Nhập tên và thông tin nhận diện cho mẫu sản phẩm.</p></div></div><div className="admin-form-grid"><label className="admin-field"><span>Tên sản phẩm *</span><input value={draft.name} onChange={(event) => setDraft((old) => ({ ...old, name: event.target.value, slug: old.slug === slugify(old.name) || !old.slug ? slugify(event.target.value) : old.slug }))} placeholder="Ví dụ: VeloAxis R1" /></label><label className="admin-field"><span>Slug *</span><input value={draft.slug} onChange={(event) => update("slug", slugify(event.target.value))} placeholder="veloaxis-r1" /></label><label className="admin-field"><span>Loại sản phẩm *</span><select value={draft.kind} onChange={(event) => setKind(event.target.value as AdminProductKind)}><option value="BIKE">Xe đạp</option><option value="ACCESSORY">Phụ kiện</option></select></label><label className="admin-field"><span>Danh mục *</span><select value={draft.categoryId} onChange={(event) => update("categoryId", event.target.value)}><option value="">Chọn danh mục</option>{availableCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select>{availableCategories.length === 0 && <small className="admin-field-hint">Chưa có danh mục đang hiển thị cho loại này.</small>}</label><label className="admin-field"><span>Thương hiệu</span><select value={draft.brandId ?? ""} onChange={(event) => update("brandId", event.target.value || null)}><option value="">Không gán thương hiệu</option>{brands.filter((brand) => brand.active).map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select></label><label className="admin-field"><span>Model</span><input value={draft.model} onChange={(event) => update("model", event.target.value)} placeholder="Mã hoặc dòng sản phẩm" /></label><label className="admin-field"><span>Năm sản xuất</span><input type="number" min="1900" max="2100" value={draft.year ?? ""} onChange={(event) => update("year", event.target.value ? Number(event.target.value) : null)} /></label><label className="admin-field"><span>Bảo hành</span><input value={draft.warranty} onChange={(event) => update("warranty", event.target.value)} placeholder="24 tháng" /></label><label className="admin-field full"><span>Mô tả ngắn</span><textarea rows={2} value={draft.shortDescription} onChange={(event) => update("shortDescription", event.target.value)} placeholder="Mô tả hiển thị trong danh sách sản phẩm" /></label><label className="admin-field full"><span>Mô tả chi tiết *</span><textarea rows={5} value={draft.description} onChange={(event) => update("description", event.target.value)} placeholder="Mô tả công năng, chất liệu và lợi ích của sản phẩm" /></label></div></section>}
        {tab === 1 && <section className="admin-form-section"><div className="admin-section-heading"><div><h2>Thông số kỹ thuật</h2><p>{draft.kind === "BIKE" ? "Các thông số xe đạp. Để trống thông tin chưa xác nhận." : "Thông số phụ kiện thay đổi theo nhóm sản phẩm."}</p></div></div><div className="admin-spec-grid">{(draft.kind === "BIKE" ? bikeSpecs : accessorySpecs).map((label) => <label className="admin-field" key={label}><span>{label}</span><input value={draft.specs[label] ?? ""} onChange={(event) => update("specs", { ...draft.specs, [label]: event.target.value })} placeholder="Chưa cập nhật" /></label>)}</div><label className="admin-field"><span>Thông số khác</span><textarea rows={3} value={draft.specs["Thông số khác"] ?? ""} onChange={(event) => update("specs", { ...draft.specs, ["Thông số khác"]: event.target.value })} placeholder="Thông tin bổ sung (nếu có)" /></label></section>}
        {tab === 2 && <section className="admin-form-section"><div className="admin-section-heading"><div><h2>Hình ảnh sản phẩm</h2><p>Ảnh được lưu thành dữ liệu mẫu trong phiên trình duyệt, không tải lên GCS.</p></div><button className="admin-button" onClick={() => fileInput.current?.click()}><AdminIcon name="plus" /> Thêm ảnh</button><input ref={fileInput} type="file" accept="image/*" multiple hidden onChange={chooseImages} /></div>{imageError && <div className="admin-callout warning" role="alert"><AdminIcon name="alert" /> {imageError}</div>}{draft.images.length === 0 ? <div className="admin-upload-empty"><AdminIcon name="download" size={28} /><strong>Chưa có hình ảnh</strong><p>Chọn ảnh JPG, PNG hoặc WebP, tối đa 5 MB mỗi ảnh.</p><button className="admin-button primary" onClick={() => fileInput.current?.click()}>Chọn ảnh từ máy</button></div> : <div className="admin-image-grid">{draft.images.map((image, index) => <article className="admin-image-card" key={image.id}><img src={image.src} alt={image.alt} /><div className="admin-image-card-body"><div className="admin-image-card-title"><strong>Ảnh {index + 1}</strong>{image.isPrimary && <span>Ảnh chính</span>}</div><label className="admin-field"><span>Mô tả ảnh</span><input value={image.alt} onChange={(event) => updateImage(image.id, { alt: event.target.value })} /></label><label className="admin-field"><span>Gán cho SKU</span><select multiple value={image.variantIds} onChange={(event) => updateImage(image.id, { variantIds: Array.from(event.target.selectedOptions).map((option) => option.value) })}>{draft.variants.map((sku) => <option key={sku.id} value={sku.id}>{sku.sku}</option>)}</select></label><div className="admin-image-actions"><button className="admin-icon-button" aria-label="Di chuyển ảnh lên" onClick={() => moveImage(image.id, -1)} disabled={index === 0}>↑</button><button className="admin-icon-button" aria-label="Di chuyển ảnh xuống" onClick={() => moveImage(image.id, 1)} disabled={index === draft.images.length - 1}>↓</button><button className="admin-inline-action" onClick={() => { setReplaceImageId(image.id); fileInput.current?.click(); }}>Thay ảnh</button><button className="admin-inline-action" onClick={() => updateImage(image.id, { isPrimary: true })}>Chọn ảnh chính</button><button className="admin-inline-action danger-text" onClick={() => removeImage(image.id)}>Gỡ ảnh</button></div></div></article>)}</div>}</section>}
        {tab === 3 && <section className="admin-form-section"><div className="admin-section-heading"><div><h2>SKU và giá bán</h2><p>Mỗi phiên bản có mã, giá, trạng thái và cấu hình độc lập.</p></div><button className="admin-button primary" onClick={addSku}><AdminIcon name="plus" /> Thêm SKU</button></div>{draft.variants.length === 0 ? <div className="admin-upload-empty"><AdminIcon name="package" size={28} /><strong>Chưa có phiên bản</strong><p>Thêm ít nhất một SKU để có thể xuất bản sản phẩm.</p><button className="admin-button primary" onClick={addSku}>Thêm SKU đầu tiên</button></div> : <div className="admin-sku-editor-list">{draft.variants.map((sku, index) => <article className="admin-sku-editor" key={sku.id}><div className="admin-sku-editor-head"><div><span>PHIÊN BẢN {String(index + 1).padStart(2, "0")}</span><strong>{sku.sku || "SKU chưa đặt mã"}</strong></div><button className="admin-icon-button danger-icon" onClick={() => removeSku(sku.id)} aria-label={`Xóa SKU ${sku.sku}`}><AdminIcon name="close" /></button></div><div className="admin-form-grid"><label className="admin-field"><span>Mã SKU *</span><input value={sku.sku} onChange={(event) => updateSku(sku.id, { sku: event.target.value.trim().toUpperCase() })} /></label><label className="admin-field"><span>Màu sắc</span><input value={sku.color} onChange={(event) => updateSku(sku.id, { color: event.target.value })} /></label><label className="admin-field"><span>Kích cỡ</span><input value={sku.size} onChange={(event) => updateSku(sku.id, { size: event.target.value.toUpperCase() })} placeholder="S / M / L" /></label><label className="admin-field"><span>Cấu hình</span><input value={sku.configuration} onChange={(event) => updateSku(sku.id, { configuration: event.target.value })} /></label><label className="admin-field"><span>Giá niêm yết (VND) *</span><input type="number" min="0" step="1" value={sku.listPrice} onChange={(event) => updateSku(sku.id, { listPrice: Number(event.target.value), price: Number(event.target.value) })} /></label><label className="admin-field"><span>Giá giảm (VND)</span><input type="number" min="0" step="1" value={sku.salePrice ?? ""} onChange={(event) => updateSku(sku.id, { salePrice: event.target.value ? Number(event.target.value) : undefined, price: event.target.value ? Number(event.target.value) : sku.listPrice })} placeholder="Không giảm" /></label><label className="admin-field"><span>Bắt đầu giảm</span><input type="datetime-local" value={sku.saleStart?.slice(0, 16) ?? ""} onChange={(event) => updateSku(sku.id, { saleStart: event.target.value ? new Date(event.target.value).toISOString() : undefined })} /></label><label className="admin-field"><span>Kết thúc giảm</span><input type="datetime-local" value={sku.saleEnd?.slice(0, 16) ?? ""} onChange={(event) => updateSku(sku.id, { saleEnd: event.target.value ? new Date(event.target.value).toISOString() : undefined })} /></label><label className="admin-field"><span>Trạng thái SKU</span><select value={sku.status} onChange={(event) => updateSku(sku.id, { status: event.target.value as "ACTIVE" | "HIDDEN" })}><option value="ACTIVE">Đang bán</option><option value="HIDDEN">Đang ẩn</option></select></label><label className="admin-field"><span>Ảnh đại diện SKU</span><select value={sku.imageId ?? ""} onChange={(event) => updateSku(sku.id, { imageId: event.target.value || undefined })}><option value="">Dùng ảnh chính</option>{draft.images.map((image, imageIndex) => <option key={image.id} value={image.id}>Ảnh {imageIndex + 1}</option>)}</select></label></div><div className="admin-sku-price-preview"><span>Giá hiệu lực hiện tại</span><strong>{formatVnd(effectiveSkuPrice(sku))}</strong></div></article>)}</div>}</section>}
        {tab === 4 && <section className="admin-form-section"><div className="admin-section-heading"><div><h2>Tồn kho theo SKU</h2><p>Tồn khả dụng được tính bằng tồn thực trừ lượng đang giữ. Lượng đang giữ không thể chỉnh trực tiếp.</p></div></div>{draft.variants.length === 0 ? <div className="admin-callout warning"><AdminIcon name="alert" /> Hãy thêm SKU ở tab “SKU và giá” trước khi khai báo tồn kho.</div> : <div className="admin-table-wrap"><table className="admin-table inventory-table"><thead><tr><th>SKU / Cấu hình</th><th className="numeric">Tồn thực</th><th className="numeric">Đang giữ</th><th className="numeric">Khả dụng</th></tr></thead><tbody>{draft.variants.map((sku) => <tr key={sku.id} id={`sku-${sku.id}`} className={requestedSkuId === sku.id ? "admin-sku-row-highlight" : undefined}><td><strong>{sku.sku}</strong><small>{sku.configuration}</small></td><td className="numeric"><strong>{sku.stockOnHand}</strong></td><td className="numeric"><strong>{sku.reserved}</strong></td><td className="numeric"><strong className={availableStock(sku) <= 3 ? "admin-low-stock" : ""}>{availableStock(sku)}</strong><button className="admin-inline-action" onClick={() => { setStockTarget(sku); setStockDirection("INCREASE"); setStockQuantity("1"); setStockReason(""); setStockError(""); }}>Điều chỉnh</button></td></tr>)}</tbody></table></div>}<div className="admin-inventory-note"><AdminIcon name="info" size={16} /><p>Đây là dữ liệu khởi tạo hoặc chỉnh sửa trong bản xem trước. Khi tích hợp API, mọi điều chỉnh kho phải được xác nhận lại ở Backend.</p></div></section>}
      </div>
    </div>
    <div className="admin-editor-bottom"><Link className="admin-button" to="/admin/products">Hủy và quay lại</Link><div><button className="admin-button" onClick={() => setTab((old) => Math.max(0, old - 1))} disabled={tab === 0}>Quay lại</button><button className="admin-button" onClick={() => setTab((old) => Math.min(4, old + 1))} disabled={tab === 4}>Tiếp theo <AdminIcon name="chevron" size={14} /></button></div></div>
    {stockTarget && <Modal title="Điều chỉnh tồn kho" description="Xem trước tồn thực và tồn khả dụng trước khi xác nhận." onClose={() => setStockTarget(null)}><form className="admin-form" onSubmit={submitStock}><div className="admin-selected-sku"><strong>{draft.name || "Sản phẩm mới"}</strong><span>{stockTarget.sku}</span></div><div className="admin-stock-current"><div><small>Tồn thực</small><strong>{stockTarget.stockOnHand}</strong></div><div><small>Đang giữ</small><strong>{stockTarget.reserved}</strong></div><div><small>Khả dụng</small><strong>{availableStock(stockTarget)}</strong></div></div><label className="admin-field full"><span>Loại điều chỉnh</span><select value={stockDirection} onChange={(event) => setStockDirection(event.target.value as "INCREASE" | "DECREASE")}><option value="INCREASE">Tăng tồn</option><option value="DECREASE">Giảm tồn</option></select></label><label className="admin-field full"><span>Số lượng *</span><input type="number" min="1" step="1" value={stockQuantity} onChange={(event) => setStockQuantity(event.target.value)} /></label><label className="admin-field full"><span>Lý do *</span><input value={stockReason} onChange={(event) => setStockReason(event.target.value)} placeholder="Ví dụ: Nhập hàng từ nhà cung cấp" /></label><div className="admin-stock-preview full"><span>Tồn thực sau điều chỉnh <strong>{Number.isFinite(stockNextOnHand) ? stockNextOnHand : "—"}</strong></span><span>Khả dụng dự kiến <strong>{Number.isFinite(stockNextOnHand) ? stockNextOnHand - stockTarget.reserved : "—"}</strong></span></div>{stockError && <p className="admin-form-error" role="alert">{stockError}</p>}<div className="admin-modal-actions"><button type="button" className="admin-button" onClick={() => setStockTarget(null)}>Hủy</button><button className="admin-button primary">Xác nhận điều chỉnh</button></div></form></Modal>}
  </>;
}
