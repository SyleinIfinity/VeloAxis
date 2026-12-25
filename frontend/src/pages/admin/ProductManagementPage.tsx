import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router";
import { AdminMasterDetail } from "../../features/admin/components/AdminMasterDetail";
import { AdminIcon, EmptyState, PageHeader, formatDate, formatVnd } from "../../features/admin/components/AdminUI";
import { ProductPicture, ProductStatusBadge, formatProductRange } from "../../features/admin/components/ProductPresentation";
import { SkuPriceDialog, SkuStockDialog } from "../../features/admin/components/ProductSkuDialogs";
import type { AdminProduct, AdminProductKind, ProductStatus } from "../../features/admin/model/admin";
import { availableStock, effectiveSkuPrice, emptyProductFilters, filterProducts, productKindLabel, productSpecFields, productStatusLabels, productSummary, saleScheduleLabel, resolveNewProductKind, validateProductDraft, type ProductFilters } from "../../features/admin/model/products";
import { useAdminStore } from "../../features/admin/store/AdminStore";
import { ProductEditor } from "./ProductFormPage";

const productsPath = "/admin/products";
const newPath = (kind: AdminProductKind) => `${productsPath}/new?kind=${kind}`;
const productPath = (id: string) => `${productsPath}/${id}`;

function NewProductMenu({ disabled, onChoose }: { disabled: boolean; onChoose: (kind: AdminProductKind) => void }) {
  const [open, setOpen] = useState(false);
  return <div className="admin-product-new-menu" onKeyDown={(event) => { if (event.key === "Escape") setOpen(false); }}>
    <button className="admin-button primary" disabled={disabled} aria-expanded={open && !disabled} onClick={() => setOpen(!open)}><AdminIcon name="plus" size={16} /> Thêm mới <AdminIcon name="down" size={14} /></button>
    {open && !disabled && <div className="admin-product-new-dropdown">
      <button onClick={() => { setOpen(false); onChoose("BIKE"); }}><AdminIcon name="bike" /> Thêm xe đạp</button>
      <button onClick={() => { setOpen(false); onChoose("ACCESSORY"); }}><AdminIcon name="package" /> Thêm phụ kiện</button>
    </div>}
  </div>;
}

function ProductDetail({ product, onEdit, requestedSku, scrollToStock }: {
  product: AdminProduct; onEdit: () => void; requestedSku: string | null; scrollToStock: boolean;
}) {
  const { products, categories, brands, updateProductStatus, updateSkuPrice, adjustStock } = useAdminStore();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [dialog, setDialog] = useState<{ skuId: string; action: "price" | "stock" } | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const category = categories.find((item) => item.id === product.categoryId);
  const brand = brands.find((item) => item.id === product.brandId);
  const summary = productSummary(product);
  const cover = product.images.find((item) => item.id === selectedImage) ?? summary.image;
  const specs = productSpecFields(product.kind, category?.name, product.specs).filter((field) => product.specs[field]?.trim());
  const target = product.variants.find((sku) => sku.id === dialog?.skuId);
  useEffect(() => {
    if (!scrollToStock && !requestedSku) return;
    const frame = requestAnimationFrame(() => {
      const element = (requestedSku && document.getElementById(`sku-${requestedSku}`)) || document.getElementById("product-variants");
      element?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [product.id, requestedSku, scrollToStock]);

  function changeStatus(status: ProductStatus) {
    if (status === "ACTIVE") {
      const validation = validateProductDraft(product, products, categories, true);
      if (validation.length) { setErrors(validation); return; }
    }
    const action = status === "ACTIVE" ? "Xuất bản" : status === "HIDDEN" ? "Ẩn" : "Ngừng bán";
    if (!window.confirm(`${action} sản phẩm “${product.name || "Chưa đặt tên"}” trong dữ liệu mẫu?`)) return;
    updateProductStatus(product.id, status);
    setErrors([]);
    setNotice(`Đã cập nhật trạng thái: ${productStatusLabels[status]}.`);
  }
  return <div className="admin-product-stack">
    <section className="admin-card">
      <div className="admin-product-heading">
        <div><small>{productKindLabel(product.kind)}</small><h2>{product.name || "Sản phẩm chưa đặt tên"}</h2><ProductStatusBadge status={product.status} /></div>
        <div className="admin-product-actions">
          <button className="admin-button primary" onClick={onEdit}><AdminIcon name="edit" size={15} /> Chỉnh sửa</button>
          {(product.status === "DRAFT" || product.status === "HIDDEN") && <button className="admin-button" onClick={() => changeStatus("ACTIVE")}>Xuất bản</button>}
          {product.status === "ACTIVE" && <button className="admin-button" onClick={() => changeStatus("HIDDEN")}>Ẩn</button>}
          {(product.status === "ACTIVE" || product.status === "HIDDEN") && <button className="admin-button danger-outline" onClick={() => changeStatus("DISCONTINUED")}>Ngừng bán</button>}
        </div>
      </div>
      {notice && <p className="admin-callout success" role="status">{notice}</p>}
      {errors.length > 0 && <div className="admin-product-validation" role="alert"><strong>Chưa thể xuất bản</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul><button className="admin-button small" onClick={onEdit}>Bổ sung thông tin</button></div>}
      <div className="admin-product-hero">
        <div className="admin-product-gallery">
          <ProductPicture src={cover?.src} alt={cover?.alt || product.name} className="admin-cover-photo" />
          {product.images.length > 1 && <div className="admin-product-thumbnails">{product.images.map((item, index) => <button key={item.id} aria-label={`Xem ảnh ${index + 1}${item.isPrimary ? " (ảnh bìa)" : ""}`} aria-pressed={cover?.id === item.id} onClick={() => setSelectedImage(item.id)}><ProductPicture src={item.src} alt={item.alt} /></button>)}</div>}
        </div>
        <div className="admin-product-meta">
          <div><small>Khoảng giá</small><strong className="admin-product-price">{formatProductRange(product)}</strong></div>
          <div className="admin-product-total-stock"><strong>{summary.stock}</strong><span> Tổng tồn khả dụng · {product.variants.length} SKU</span></div>
          <dl className="admin-product-facts">
            <div><dt>Danh mục</dt><dd>{category?.name ?? "Chưa gán"}</dd></div><div><dt>Thương hiệu</dt><dd>{brand?.name ?? "Chưa gán"}</dd></div>
            <div><dt>Model</dt><dd>{product.model || "—"}</dd></div><div><dt>Năm sản xuất</dt><dd>{product.year ?? "—"}</dd></div><div><dt>Bảo hành</dt><dd>{product.warranty || "—"}</dd></div>
          </dl>
          {product.shortDescription && <p className="admin-product-description">{product.shortDescription}</p>}
        </div>
      </div>
      {product.description && <div className="admin-product-description-block"><h3>Mô tả chi tiết</h3><p className="admin-product-description">{product.description}</p></div>}
    </section>
    <section className="admin-card">
      <div className="admin-product-section-title"><h3>Thông số kỹ thuật · {productKindLabel(product.kind)}</h3></div>
      {specs.length ? <dl className="admin-product-specs">{specs.map((field) => <div key={field}><dt>{field}</dt><dd>{product.specs[field]}</dd></div>)}</dl> : <p className="admin-product-muted">Chưa có thông số kỹ thuật.</p>}
    </section>
    <section className="admin-card" id="product-variants">
      <div className="admin-product-section-title"><h3>Biến thể, Giá &amp; Tồn kho</h3><p>{product.variants.length} SKU · {summary.stock} sản phẩm khả dụng</p></div>
      {!product.variants.length && <p className="admin-product-muted">Chưa có SKU. Chọn Chỉnh sửa để bổ sung.</p>}
      <div className="admin-sku-editor-list">{product.variants.map((sku) => {
        const skuPhoto = product.images.find((item) => item.id === sku.imageId) ?? product.images.find((item) => item.variantIds.includes(sku.id)) ?? summary.image;
        return <article id={`sku-${sku.id}`} className={`admin-sku-editor${requestedSku === sku.id ? " is-highlighted" : ""}`} key={sku.id}>
          <div className="admin-product-heading"><div className="admin-product-sku-title"><ProductPicture src={skuPhoto?.src} alt={skuPhoto?.alt || product.name} /><div><strong>{sku.sku}</strong><p>{[sku.color, sku.size, sku.configuration].filter(Boolean).join(" · ") || "Phiên bản mặc định"}</p></div></div><span className={`admin-badge ${sku.status === "ACTIVE" ? "success" : "warning"}`}><i />{sku.status === "ACTIVE" ? "Đang bán" : "Đang ẩn"}</span></div>
          <div className="admin-product-sku-metrics"><div><small>Giá niêm yết</small><strong>{formatVnd(sku.listPrice)}</strong></div><div><small>Giá khuyến mãi</small><strong>{sku.salePrice === undefined ? "—" : formatVnd(sku.salePrice)}</strong></div><div><small>Giá áp dụng</small><strong>{formatVnd(effectiveSkuPrice(sku))}</strong></div></div>
          <p className="admin-product-muted">{saleScheduleLabel(sku)}{sku.saleStart && sku.saleEnd && <> · {formatDate(sku.saleStart)} – {formatDate(sku.saleEnd)}</>}</p>
          <div className="admin-stock-current"><div><small>Tồn thực</small><strong>{sku.stockOnHand}</strong></div><div><small>Đang giữ</small><strong>{sku.reserved}</strong></div><div><small>Khả dụng</small><strong>{availableStock(sku)}</strong></div></div>
          <div className="admin-product-actions"><button className="admin-button" onClick={() => setDialog({ skuId: sku.id, action: "price" })}>Chỉnh giá</button><button className="admin-button" onClick={() => setDialog({ skuId: sku.id, action: "stock" })}>Điều chỉnh tồn</button></div>
          {!!sku.stockMovements?.length && <details className="admin-product-options"><summary>Lịch sử điều chỉnh tồn ({sku.stockMovements.length})</summary><ul className="admin-product-movements">{[...sku.stockMovements].reverse().map((entry) => <li key={entry.id}><strong>{entry.direction === "INCREASE" ? "+" : "−"}{entry.quantity} · Tồn sau: {entry.stockAfter}</strong><span>{entry.reason} · {formatDate(entry.createdAt)}</span></li>)}</ul></details>}
        </article>;
      })}</div>
    </section>
    {target && dialog?.action === "price" && <SkuPriceDialog key={target.id} sku={target} productName={product.name} onClose={() => setDialog(null)} onSave={(price, sale, start, end) => { updateSkuPrice(product.id, target.id, price, sale, start, end); setDialog(null); setNotice("Đã cập nhật giá SKU trong dữ liệu mẫu."); }} />}
    {target && dialog?.action === "stock" && <SkuStockDialog key={target.id} sku={target} productName={product.name} onClose={() => setDialog(null)} onSave={(direction, amount, reason) => { adjustStock(product.id, target.id, direction, amount, reason); setDialog(null); setNotice("Đã điều chỉnh tồn kho trong dữ liệu mẫu."); }} />}
  </div>;
}

export function ProductsPage() {
  const { products, categories, brands, saveProduct } = useAdminStore();
  const navigate = useNavigate();
  const location = useLocation();
  const route = useParams()["*"] ?? "";
  const [params] = useSearchParams();
  const [filters, setFilters] = useState<ProductFilters>(emptyProductFilters);
  const [notice, setNotice] = useState("");
  const visible = filterProducts(products, filters);
  const creating = route === "new";
  const kind = resolveNewProductKind(params.get("kind"));
  const selected = creating ? undefined : route ? products.find((product) => product.id === route) : visible[0];
  const editing = Boolean(selected && route && params.get("edit") === "1");
  const locked = creating || editing;

  function changeFilter<K extends keyof ProductFilters>(key: K, value: ProductFilters[K]) {
    setFilters((old) => ({ ...old, [key]: value, ...(key === "kind" ? { category: "all" } : {}) }));
    setNotice("");
    if (route) navigate(productsPath);
  }
  function chooseKind(nextKind: AdminProductKind) {
    setNotice("");
    navigate(newPath(nextKind));
  }
  function save(product: AdminProduct) {
    saveProduct(product);
    if (creating) setFilters(emptyProductFilters);
    setNotice("Đã lưu sản phẩm trong dữ liệu mẫu của phiên hiện tại.");
    navigate(productPath(product.id), { replace: true });
  }

  const list = <div className="admin-card admin-product-list-card">
    <div className="admin-product-list-controls">
      <label className="admin-search-box"><AdminIcon name="search" size={16} /><input aria-label="Tìm sản phẩm" placeholder="Tìm tên, mã SKU..." disabled={locked} value={filters.query} onChange={(event) => changeFilter("query", event.target.value)} /></label>
      <div className="admin-product-kind-filter" aria-label="Lọc loại sản phẩm">{(["all", "BIKE", "ACCESSORY"] as const).map((value) => <button key={value} disabled={locked} aria-pressed={filters.kind === value} onClick={() => changeFilter("kind", value)}>{value === "all" ? "Tất cả" : productKindLabel(value)}</button>)}</div>
      <label className="admin-field"><span>Trạng thái</span><select disabled={locked} value={filters.status} onChange={(event) => changeFilter("status", event.target.value as ProductFilters["status"])}><option value="all">Tất cả trạng thái</option>{Object.entries(productStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <details className="admin-product-list-filters"><summary>Danh mục / Thương hiệu</summary><div className="admin-form-grid">
        <label className="admin-field"><span>Danh mục</span><select disabled={locked} value={filters.category} onChange={(event) => changeFilter("category", event.target.value)}><option value="all">Tất cả</option>{categories.filter((item) => filters.kind === "all" || item.kind === filters.kind).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label className="admin-field"><span>Thương hiệu</span><select disabled={locked} value={filters.brand} onChange={(event) => changeFilter("brand", event.target.value)}><option value="all">Tất cả</option>{brands.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      </div></details>
      <div className="admin-product-list-count"><span>{visible.length}/{products.length} sản phẩm</span><button className="admin-text-link" disabled={locked} onClick={() => { setFilters(emptyProductFilters); navigate(productsPath); }}>Xóa lọc</button></div>
    </div>
    {locked && <p className="admin-product-locked">Lưu hoặc hủy biểu mẫu để chọn sản phẩm khác.</p>}
    <div className="admin-product-list-items">
      {visible.map((product) => {
        const summary = productSummary(product);
        return <button key={product.id} disabled={locked} aria-current={selected?.id === product.id ? "true" : undefined} className={`admin-product-list-row${selected?.id === product.id ? " selected" : ""}`} onClick={() => { setNotice(""); navigate(productPath(product.id)); }}>
          <ProductPicture src={summary.image?.src} alt={summary.image?.alt || product.name} />
          <div className="admin-product-list-copy"><strong>{product.name || "Sản phẩm chưa đặt tên"}</strong><span className="admin-product-list-price">{formatProductRange(product)}</span><span className="admin-product-list-bottom"><span>{product.variants.length} SKU · Khả dụng: {summary.stock}{summary.stock === 0 && product.variants.length > 0 ? " · Hết hàng" : ""}</span><ProductStatusBadge status={product.status} /></span></div>
          <AdminIcon name="chevron" size={14} />
        </button>;
      })}
      {!visible.length && <EmptyState title="Không có sản phẩm" description="Thử thay đổi bộ lọc hoặc tạo sản phẩm mới." />}
    </div>
  </div>;

  let detail;
  if (creating && kind) detail = <ProductEditor key={kind} kind={kind} onSave={save} onCancel={() => navigate(productsPath)} />;
  else if (creating) detail = <section className="admin-card admin-product-stack"><h2>Chọn loại sản phẩm</h2><div className="admin-product-choose-grid"><button className="admin-button" onClick={() => chooseKind("BIKE")}><AdminIcon name="bike" /> Thêm xe đạp</button><button className="admin-button" onClick={() => chooseKind("ACCESSORY")}><AdminIcon name="package" /> Thêm phụ kiện</button></div><div><button className="admin-button" onClick={() => navigate(productsPath)}>Hủy</button></div></section>;
  else if (selected && editing) detail = <ProductEditor key={selected.id} current={selected} kind={selected.kind} onSave={save} onCancel={() => navigate(productPath(selected.id), { replace: true })} />;
  else if (selected) detail = <ProductDetail key={selected.id} product={selected} onEdit={() => { setNotice(""); navigate(`${productPath(selected.id)}?edit=1`); }} requestedSku={params.get("sku") ?? (location.hash.startsWith("#sku-") ? location.hash.slice(5) : null)} scrollToStock={params.get("tab") === "stock"} />;
  else detail = <section className="admin-card"><EmptyState title={route ? "Không tìm thấy sản phẩm" : "Chưa có sản phẩm để xem"} description={route ? "Sản phẩm không tồn tại trong dữ liệu mẫu." : "Điều chỉnh bộ lọc hoặc chọn Thêm mới."} action={route ? <button className="admin-button" onClick={() => navigate(productsPath)}>Quay lại danh sách</button> : undefined} /></section>;

  return <>
    <PageHeader eyebrow="DANH MỤC / SẢN PHẨM" title="Quản lý sản phẩm" description="Xem thông tin, quản lý biến thể, giá và tồn kho." action={<NewProductMenu disabled={locked} onChoose={chooseKind} />} />
    <AdminMasterDetail list={list} listLabel="Danh sách sản phẩm" detailLabel="Thông tin sản phẩm" detailOpen={Boolean(route)} detail={<>
      {route && !locked && <button className="admin-button admin-master-back" onClick={() => { setNotice(""); navigate(productsPath); }}><AdminIcon name="back" size={16} /> Danh sách sản phẩm</button>}
      {notice && <p className="admin-callout success" role="status">{notice}</p>}
      {selected && !visible.some((item) => item.id === selected.id) && <p className="admin-callout warning">Sản phẩm đang xem nằm ngoài bộ lọc hiện tại.</p>}
      {detail}
    </>} />
  </>;
}
