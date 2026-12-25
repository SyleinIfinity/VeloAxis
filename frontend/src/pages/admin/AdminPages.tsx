import { useState, type FormEvent, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router";
import { useAdminStore, availableStock, effectiveSkuPrice, getPaidRevenue, nextOrderStatus } from "../../features/admin/store/AdminStore";
import type { AdminBrand, AdminCategory, AdminProduct, AdminProductKind, AdminSku } from "../../features/admin/model/admin";
import { catalogTabs, categoryHierarchy, categoryParentOptions, resolveCatalogTab, taxonomySlug, validateCategoryParent, validateTaxonomySlug, type CatalogTab } from "../../features/admin/model/taxonomy";
import { AdminIcon, EmptyState, formatDate, formatDateOnly, formatVnd, Modal, PageHeader, StatusBadge } from "../../features/admin/components/AdminUI";

const kindLabel = (kind: AdminProductKind) => kind === "BIKE" ? "Xe đạp" : "Phụ kiện";
const productImage = (product: AdminProduct) => product.images.find((image) => image.isPrimary)?.src ?? product.images[0]?.src ?? "";
const productSkuCount = (product: AdminProduct) => product.variants.length;
const productStock = (product: AdminProduct) => product.variants.reduce((sum, sku) => sum + availableStock(sku), 0);
const productPriceRange = (product: AdminProduct) => {
  if (!product.variants.length) return "Chưa có giá";
  const prices = product.variants.map((sku) => effectiveSkuPrice(sku));
  const low = Math.min(...prices); const high = Math.max(...prices);
  return low === high ? formatVnd(low) : `${formatVnd(low)} – ${formatVnd(high)}`;
};

function SearchBox({ value, onChange, placeholder = "Tìm kiếm..." }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  return <label className="admin-search-box"><AdminIcon name="search" size={17} /><input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} aria-label={placeholder} /></label>;
}
function SelectFilter({ value, onChange, children, label }: { value: string; onChange: (value: string) => void; children: ReactNode; label: string }) {
  return <label className="admin-filter-select"><span>{label}</span><select value={value} onChange={(event) => onChange(event.target.value)}>{children}</select></label>;
}
function ConfirmModal({ title, message, onConfirm, onClose, confirmLabel = "Xác nhận", danger = false }: { title: string; message: string; onConfirm: () => void; onClose: () => void; confirmLabel?: string; danger?: boolean }) {
  return <Modal title={title} onClose={onClose}><div className="admin-confirm-copy">{message}</div><div className="admin-modal-actions"><button className="admin-button" onClick={onClose}>Quay lại</button><button className={`admin-button ${danger ? "danger" : "primary"}`} onClick={onConfirm}>{confirmLabel}</button></div></Modal>;
}

export function DashboardPage() {
  const { products, orders } = useAdminStore();
  const [period, setPeriod] = useState("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const now = new Date();
  const start = period === "today"
    ? new Date(now.getFullYear(), now.getMonth(), now.getDate())
    : period === "week"
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7)
      : period === "custom" && from
        ? new Date(`${from}T00:00:00`)
        : new Date(now.getFullYear(), now.getMonth(), 1);
  const end = period === "custom" && to ? new Date(`${to}T23:59:59`) : now;
  const inPeriod = orders.filter((order) => {
    const time = Date.parse(order.created_at);
    return time >= start.getTime() && time <= end.getTime();
  });
  const paidOrders = orders.filter((order) => {
    if (order.payment_status !== "SUCCEEDED" || !order.paid_at || ["CANCELLED", "EXPIRED"].includes(order.status)) return false;
    const paidAt = Date.parse(order.paid_at);
    return paidAt >= start.getTime() && paidAt <= end.getTime();
  });
  const revenue = getPaidRevenue(paidOrders);
  const skuCount = products.reduce((sum, product) => sum + product.variants.length, 0);
  const lowStock = products.flatMap((product) => product.variants.map((sku) => ({ product, sku, available: availableStock(sku) }))).filter((item) => item.available > 0 && item.available <= 3).slice(0, 5);
  const outOfStock = products.flatMap((product) => product.variants.map((sku) => ({ product, sku, available: availableStock(sku) }))).filter((item) => item.available === 0).slice(0, 4);
  const recent = [...orders].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)).slice(0, 5);
  const chartDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - index));
    const dayOrders = paidOrders.filter((order) => order.paid_at && new Date(order.paid_at).toDateString() === date.toDateString());
    return { label: new Intl.DateTimeFormat("vi-VN", { weekday: "short", day: "2-digit" }).format(date), value: dayOrders.reduce((sum, order) => sum + order.total, 0) };
  });
  const chartMax = Math.max(1, ...chartDays.map((item) => item.value));
  const activeProducts = products.filter((item) => item.status === "ACTIVE").length;

  return <>
    <PageHeader title="Tổng quan" description="Theo dõi hoạt động cửa hàng và các việc cần xử lý." action={<span className="admin-updated"><span className="admin-live-dot" /> Dữ liệu mẫu đang hoạt động</span>} />
    <div className="admin-toolbar dashboard-toolbar"><div className="admin-periods" role="group" aria-label="Khoảng thời gian"><button className={period === "today" ? "selected" : ""} onClick={() => setPeriod("today")}>Hôm nay</button><button className={period === "week" ? "selected" : ""} onClick={() => setPeriod("week")}>Tuần này</button><button className={period === "month" ? "selected" : ""} onClick={() => setPeriod("month")}>Tháng này</button><button className={period === "custom" ? "selected" : ""} onClick={() => setPeriod("custom")}>Tùy chọn</button></div>{period === "custom" && <div className="admin-date-range"><label>Từ <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>Đến <input type="date" value={to} min={from || undefined} onChange={(event) => setTo(event.target.value)} /></label></div>}</div>
    <div className="admin-stat-grid">
      <StatCard label="Đơn hàng trong kỳ" value={String(inPeriod.length)} note="Theo ngày tạo đơn" icon="shopping" tone="orange" />
      <StatCard label="Đơn đã thu" value={String(paidOrders.length)} note="Mỗi đơn chỉ tính một lần" icon="check" tone="green" />
      <StatCard label="Tổng thu" value={formatVnd(revenue)} note="Theo thời điểm thu hợp lệ" icon="package" tone="blue" />
      <StatCard label="Mẫu sản phẩm" value={String(activeProducts)} note={`${skuCount} phiên bản SKU`} icon="bike" tone="purple" />
    </div>
    <div className="admin-dashboard-grid">
      <section className="admin-card admin-chart-card"><div className="admin-card-heading"><div><h2>Doanh thu theo ngày</h2><p>Chỉ tính khoản thu thành công đã được phân bổ cho đơn.</p></div><span className="admin-chart-legend"><i /> Doanh thu</span></div><div className="admin-chart"><div className="admin-chart-axis"><span>100%</span><span>75%</span><span>50%</span><span>25%</span><span>0</span></div><div className="admin-chart-bars">{chartDays.map((item) => <div className="admin-chart-column" key={item.label}><div className="admin-chart-bar-wrap"><div className="admin-chart-bar" style={{ height: `${Math.max(2, item.value / chartMax * 100)}%` }} title={`${item.label}: ${formatVnd(item.value)}`} /></div><span>{item.label}</span></div>)}</div></div></section>
      <section className="admin-card"><div className="admin-card-heading"><div><h2>Tình trạng đơn hàng</h2><p>Phân loại theo trạng thái hiện tại.</p></div></div><div className="admin-status-breakdown">{(["PENDING_PAYMENT", "CONFIRMED", "PREPARING", "SHIPPING", "COMPLETED", "CANCELLED", "EXPIRED"] as const).map((status) => { const count = inPeriod.filter((order) => order.status === status).length; const labels: Record<string, string> = { PENDING_PAYMENT: "Chờ thanh toán", CONFIRMED: "Đã xác nhận", PREPARING: "Đang chuẩn bị", SHIPPING: "Đang giao", COMPLETED: "Hoàn thành", CANCELLED: "Đã hủy", EXPIRED: "Hết hạn" }; return <div className="admin-breakdown-row" key={status}><span>{labels[status]}</span><strong>{count}</strong><div className="admin-breakdown-track"><i style={{ width: `${inPeriod.length ? count / inPeriod.length * 100 : 0}%` }} /></div></div>; })}</div></section>
    </div>
    <div className="admin-dashboard-grid lower">
      <section className="admin-card"><div className="admin-card-heading"><div><h2>Đơn hàng gần đây</h2><p>Các đơn mới nhất trong hệ thống.</p></div><Link to="/admin/orders" className="admin-text-link">Xem tất cả <AdminIcon name="chevron" size={14} /></Link></div><div className="admin-table-wrap"><table className="admin-table compact"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Trạng thái</th></tr></thead><tbody>{recent.map((order) => <tr key={order.id}><td><Link className="admin-code-link" to={`/admin/orders/${order.id}`}>{order.number}</Link><small>{formatDateOnly(order.created_at)}</small></td><td>{order.recipient.full_name}</td><td className="numeric">{formatVnd(order.total)}</td><td><StatusBadge value={order.status} /></td></tr>)}</tbody></table></div></section>
      <section className="admin-card"><div className="admin-card-heading"><div><h2>Cảnh báo tồn kho</h2><p>SKU còn khả dụng từ 1 đến 3 sản phẩm.</p></div><Link to="/admin/products" className="admin-text-link">Quản lý <AdminIcon name="chevron" size={14} /></Link></div>{lowStock.length === 0 && outOfStock.length === 0 ? <EmptyState title="Tồn kho ổn định" description="Chưa có SKU nào dưới ngưỡng cảnh báo." /> : <div className="admin-stock-alert-list">{lowStock.map(({ product, sku, available }) => <div className="admin-stock-alert" key={sku.id}><span className="admin-stock-alert-icon"><AdminIcon name="alert" size={17} /></span><div><strong>{product.name}</strong><small><Link className="admin-code-link" to={`/admin/products/${product.id}?tab=stock&sku=${sku.id}#sku-${sku.id}`}>{sku.sku}</Link></small></div><StatusBadge value="LOW" /><b>{available}</b></div>)}{outOfStock.map(({ product, sku }) => <div className="admin-stock-alert" key={sku.id}><span className="admin-stock-alert-icon danger"><AdminIcon name="alert" size={17} /></span><div><strong>{product.name}</strong><small><Link className="admin-code-link" to={`/admin/products/${product.id}?tab=stock&sku=${sku.id}#sku-${sku.id}`}>{sku.sku}</Link></small></div><StatusBadge value="OUT" /><b>0</b></div>)}</div>}</section>
    </div>
  </>;
}
function StatCard({ label, value, note, icon, tone }: { label: string; value: string; note: string; icon: string; tone: string }) {
  return <div className="admin-stat-card"><div className={`admin-stat-icon ${tone}`}><AdminIcon name={icon} size={19} /></div><div className="admin-stat-label">{label}</div><strong>{value}</strong><small>{note}</small></div>;
}

const catalogTabLabels: Record<CatalogTab, string> = {
  categories: "Danh mục",
  brands: "Thương hiệu",
};

export function CatalogManagementPage() {
  const [params, setParams] = useSearchParams();
  const tab = resolveCatalogTab(params.get("tab"));

  function selectTab(next: CatalogTab) {
    if (next !== tab) {
      const nextParams = new URLSearchParams(params);
      nextParams.set("tab", next);
      setParams(nextParams);
    }
  }

  if (params.get("tab") !== tab) {
    const nextParams = new URLSearchParams(params);
    nextParams.set("tab", tab);
    return <Navigate to={{ search: nextParams.toString() }} replace />;
  }

  return (
    <section className="admin-taxonomy">
      <PageHeader title="Danh mục & Thương hiệu" />
      <div className="admin-taxonomy-tabs" role="tablist" aria-label="Danh mục và thương hiệu">
        {catalogTabs.map((value) => (
          <button
            key={value}
            type="button"
            id={`catalog-tab-${value}`}
            role="tab"
            aria-selected={tab === value}
            aria-controls={`catalog-panel-${value}`}
            tabIndex={tab === value ? 0 : -1}
            onClick={() => selectTab(value)}
            onKeyDown={(event) => {
              let next: CatalogTab;
              if (event.key === "Home") next = catalogTabs[0];
              else if (event.key === "End") next = catalogTabs[1];
              else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                next = value === "categories" ? "brands" : "categories";
              } else return;
              event.preventDefault();
              selectTab(next);
              document.getElementById(`catalog-tab-${next}`)?.focus();
            }}
          >
            <AdminIcon name={value === "categories" ? "layers" : "tag"} />
            {catalogTabLabels[value]}
          </button>
        ))}
      </div>
      {catalogTabs.map((value) => (
        <div
          key={value}
          id={`catalog-panel-${value}`}
          role="tabpanel"
          aria-labelledby={`catalog-tab-${value}`}
          hidden={tab !== value}
          tabIndex={0}
        >
          {tab === value && (value === "categories" ? <CategoriesPanel /> : <BrandsPanel />)}
        </div>
      ))}
    </section>
  );
}

function TaxonomySlugOptions({ slug, onChange, open, onToggle }: {
  slug: string;
  onChange: (value: string) => void;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="admin-taxonomy-options">
      <button
        type="button"
        className="admin-taxonomy-options-toggle"
        aria-expanded={open}
        onClick={onToggle}
      >
        <AdminIcon name={open ? "down" : "chevron"} size={14} />
        Tùy chọn đường dẫn
      </button>
      {open && (
        <label className="admin-field">
          <span>Đường dẫn (slug)</span>
          <input value={slug} onChange={(event) => onChange(event.target.value)} />
          <small>Tự tạo từ tên khi thêm mới. Chỉ dùng chữ thường không dấu, số và dấu gạch nối. Đổi đường dẫn có thể ảnh hưởng liên kết đã sử dụng.</small>
        </label>
      )}
    </div>
  );
}

function TaxonomyCell({ label, children, className }: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <td role="cell" className={className}>
      <span className="admin-taxonomy-cell-label" aria-hidden="true">{label}</span>
      <div className="admin-taxonomy-cell-value">{children}</div>
    </td>
  );
}

function CategoriesPanel() {
  const { categories, saveCategory, toggleCategory, products } = useAdminStore();
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [editing, setEditing] = useState<AdminCategory | null>(null);
  const [confirm, setConfirm] = useState<AdminCategory | null>(null);
  const [error, setError] = useState("");
  const [slugOptionsOpen, setSlugOptionsOpen] = useState(false);
  const [autoSlug, setAutoSlug] = useState(false);
  const isNew = editing !== null && !categories.some((item) => item.id === editing.id);
  const visible = categoryHierarchy(categories).filter(({ item }) =>
    item.name.toLowerCase().includes(query.trim().toLowerCase()) &&
    (kind === "all" || item.kind === kind),
  );

  function openEditor(category?: AdminCategory) {
    setEditing(category ? { ...category } : {
      id: crypto.randomUUID(), name: "", slug: "", kind: kind === "ACCESSORY" ? "ACCESSORY" : "BIKE",
      parentId: null, description: "", image: "", sortOrder: categories.length + 1, active: true,
    });
    setError("");
    setSlugOptionsOpen(false);
    setAutoSlug(!category);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const draft = { ...editing, name: editing.name.trim() };
    if (!draft.name) { setError("Vui lòng nhập tên danh mục."); return; }
    const slugError = validateTaxonomySlug(categories, draft);
    if (slugError) { setError(slugError); setSlugOptionsOpen(true); return; }
    const parentError = validateCategoryParent(categories, draft);
    if (parentError) { setError(parentError); return; }
    saveCategory(draft);
    setEditing(null);
  }

  return (
    <>
      <div className="admin-card admin-list-card">
        <div className="admin-toolbar admin-taxonomy-toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm tên danh mục..." />
          <SelectFilter label="Loại" value={kind} onChange={setKind}>
            <option value="all">Tất cả loại</option>
            <option value="BIKE">Xe đạp</option>
            <option value="ACCESSORY">Phụ kiện</option>
          </SelectFilter>
          <span className="admin-result-count">{visible.length} danh mục</span>
          <button className="admin-button primary" onClick={() => openEditor()}><AdminIcon name="plus" /> Thêm danh mục</button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table admin-taxonomy-table" role="table" aria-label="Danh sách danh mục">
            <thead role="rowgroup"><tr role="row">
              {["Danh mục", "Loại", "Danh mục cha", "Sản phẩm", "Trạng thái", "Thao tác"].map((label) => (
                <th key={label} role="columnheader" scope="col" className={label === "Thao tác" ? "align-right" : label === "Sản phẩm" ? "numeric" : undefined}>{label}</th>
              ))}
            </tr></thead>
            <tbody role="rowgroup">
              {visible.map(({ item, depth }) => (
                <tr key={item.id} role="row">
                  <td role="cell" className="admin-taxonomy-name">
                    <div className="admin-item-cell" style={{ paddingInlineStart: Math.min(depth, 3) * 12 }}>
                      {item.image ? <img src={item.image} alt="" /> : <span className="admin-thumb-placeholder"><AdminIcon name="layers" /></span>}
                      <strong>{item.name}</strong>
                    </div>
                  </td>
                  <TaxonomyCell label="Loại">{kindLabel(item.kind)}</TaxonomyCell>
                  <TaxonomyCell label="Danh mục cha">{categories.find((parent) => parent.id === item.parentId)?.name ?? "—"}</TaxonomyCell>
                  <TaxonomyCell label="Sản phẩm" className="numeric">{products.filter((product) => product.categoryId === item.id).length}</TaxonomyCell>
                  <TaxonomyCell label="Trạng thái"><StatusBadge value={item.active ? "ACTIVE" : "HIDDEN"} /></TaxonomyCell>
                  <TaxonomyCell label="Thao tác">
                    <div className="admin-row-actions">
                      <button className="admin-icon-button" title="Sửa" aria-label={`Sửa ${item.name}`} onClick={() => openEditor(item)}><AdminIcon name="edit" /></button>
                      <button className="admin-icon-button" title={item.active ? "Ẩn" : "Hiện"} aria-label={item.active ? `Ẩn ${item.name}` : `Hiện ${item.name}`} onClick={() => setConfirm(item)}><AdminIcon name="eye" /></button>
                    </div>
                  </TaxonomyCell>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && <EmptyState title="Không tìm thấy danh mục" description="Thử thay đổi từ khóa hoặc bộ lọc." />}
        </div>
      </div>
      {editing && (
        <Modal title={isNew ? "Thêm danh mục" : "Sửa danh mục"} onClose={() => setEditing(null)}>
          <form className="admin-form" onSubmit={submit}>
            <label className="admin-field full">
              <span>Tên danh mục *</span>
              <input required value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value, slug: autoSlug ? taxonomySlug(event.target.value) : editing.slug })} />
            </label>
            <label className="admin-field">
              <span>Loại sản phẩm *</span>
              <select value={editing.kind} onChange={(event) => setEditing({ ...editing, kind: event.target.value as AdminProductKind, parentId: null })}>
                <option value="BIKE">Xe đạp</option><option value="ACCESSORY">Phụ kiện</option>
              </select>
            </label>
            <label className="admin-field">
              <span>Danh mục cha</span>
              <select value={editing.parentId ?? ""} onChange={(event) => setEditing({ ...editing, parentId: event.target.value || null })}>
                <option value="">Không có</option>
                {categoryParentOptions(categories, editing).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
            <label className="admin-field"><span>Ảnh đại diện (URL)</span><input value={editing.image} onChange={(event) => setEditing({ ...editing, image: event.target.value })} placeholder="/catalog/photos/..." /></label>
            <label className="admin-field"><span>Thứ tự hiển thị</span><input type="number" min="0" step="1" value={editing.sortOrder} onChange={(event) => setEditing({ ...editing, sortOrder: Number(event.target.value) })} /></label>
            {isNew && <label className="admin-check full"><input type="checkbox" checked={editing.active} onChange={(event) => setEditing({ ...editing, active: event.target.checked })} /> Hiển thị danh mục</label>}
            <label className="admin-field full"><span>Mô tả</span><textarea rows={3} value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} /></label>
            <TaxonomySlugOptions slug={editing.slug} open={slugOptionsOpen} onToggle={() => setSlugOptionsOpen(!slugOptionsOpen)} onChange={(slug) => { setAutoSlug(false); setEditing({ ...editing, slug }); }} />
            {error && <p className="admin-form-error" role="alert">{error}</p>}
            <div className="admin-modal-actions"><button type="button" className="admin-button" onClick={() => setEditing(null)}>Hủy</button><button type="submit" className="admin-button primary">Lưu danh mục</button></div>
          </form>
        </Modal>
      )}
      {confirm && <ConfirmModal title={confirm.active ? "Ẩn danh mục?" : "Hiện danh mục?"} message={confirm.active ? `Danh mục “${confirm.name}” sẽ không còn xuất hiện cho lựa chọn mới. Các sản phẩm cũ vẫn được giữ nguyên.` : `Danh mục “${confirm.name}” sẽ được hiển thị lại.`} onClose={() => setConfirm(null)} onConfirm={() => { toggleCategory(confirm.id); setConfirm(null); }} confirmLabel={confirm.active ? "Ẩn danh mục" : "Hiện danh mục"} danger={confirm.active} />}
    </>
  );
}

function BrandsPanel() {
  const { brands, saveBrand, toggleBrand, products } = useAdminStore();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<AdminBrand | null>(null);
  const [confirm, setConfirm] = useState<AdminBrand | null>(null);
  const [error, setError] = useState("");
  const [slugOptionsOpen, setSlugOptionsOpen] = useState(false);
  const [autoSlug, setAutoSlug] = useState(false);
  const isNew = editing !== null && !brands.some((item) => item.id === editing.id);
  const visible = brands.filter((brand) => `${brand.name} ${brand.country}`.toLowerCase().includes(query.trim().toLowerCase()));

  function openEditor(brand?: AdminBrand) {
    setEditing(brand ? { ...brand } : {
      id: crypto.randomUUID(), name: "", slug: "", country: "", description: "", logo: "", active: true,
    });
    setError("");
    setSlugOptionsOpen(false);
    setAutoSlug(!brand);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const draft = { ...editing, name: editing.name.trim() };
    if (!draft.name) { setError("Vui lòng nhập tên thương hiệu."); return; }
    const slugError = validateTaxonomySlug(brands, draft);
    if (slugError) { setError(slugError); setSlugOptionsOpen(true); return; }
    saveBrand(draft);
    setEditing(null);
  }

  return (
    <>
      <div className="admin-card admin-list-card">
        <div className="admin-toolbar admin-taxonomy-toolbar">
          <SearchBox value={query} onChange={setQuery} placeholder="Tìm tên hoặc quốc gia..." />
          <span className="admin-result-count">{visible.length} thương hiệu</span>
          <button className="admin-button primary" onClick={() => openEditor()}><AdminIcon name="plus" /> Thêm thương hiệu</button>
        </div>
        <div className="admin-table-wrap">
          <table className="admin-table admin-taxonomy-table" role="table" aria-label="Danh sách thương hiệu">
            <thead role="rowgroup"><tr role="row">
              {["Thương hiệu", "Quốc gia", "Sản phẩm", "Trạng thái", "Thao tác"].map((label) => (
                <th key={label} role="columnheader" scope="col" className={label === "Thao tác" ? "align-right" : label === "Sản phẩm" ? "numeric" : undefined}>{label}</th>
              ))}
            </tr></thead>
            <tbody role="rowgroup">
              {visible.map((brand) => (
                <tr key={brand.id} role="row">
                  <td role="cell" className="admin-taxonomy-name">
                    <div className="admin-item-cell">
                      {brand.logo ? <img src={brand.logo} alt="" /> : <span className="admin-brand-initial">{brand.name.slice(0, 1).toUpperCase()}</span>}
                      <strong>{brand.name}</strong>
                    </div>
                  </td>
                  <TaxonomyCell label="Quốc gia">{brand.country || "Chưa cập nhật"}</TaxonomyCell>
                  <TaxonomyCell label="Sản phẩm" className="numeric">{products.filter((product) => product.brandId === brand.id).length}</TaxonomyCell>
                  <TaxonomyCell label="Trạng thái"><StatusBadge value={brand.active ? "ACTIVE" : "HIDDEN"} /></TaxonomyCell>
                  <TaxonomyCell label="Thao tác">
                    <div className="admin-row-actions">
                      <button className="admin-icon-button" title="Sửa" aria-label={`Sửa ${brand.name}`} onClick={() => openEditor(brand)}><AdminIcon name="edit" /></button>
                      <button className="admin-icon-button" title={brand.active ? "Ẩn" : "Hiện"} aria-label={brand.active ? `Ẩn ${brand.name}` : `Hiện ${brand.name}`} onClick={() => setConfirm(brand)}><AdminIcon name="eye" /></button>
                    </div>
                  </TaxonomyCell>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && <EmptyState title="Không tìm thấy thương hiệu" description="Thử từ khóa khác hoặc thêm thương hiệu mới." />}
        </div>
      </div>
      {editing && (
        <Modal title={isNew ? "Thêm thương hiệu" : "Sửa thương hiệu"} onClose={() => setEditing(null)}>
          <form className="admin-form" onSubmit={submit}>
            <label className="admin-field full"><span>Tên thương hiệu *</span><input required value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value, slug: autoSlug ? taxonomySlug(event.target.value) : editing.slug })} /></label>
            <label className="admin-field"><span>Quốc gia</span><input value={editing.country} onChange={(event) => setEditing({ ...editing, country: event.target.value })} placeholder="Ví dụ: Việt Nam" /></label>
            <label className="admin-field"><span>Logo (URL)</span><input value={editing.logo} onChange={(event) => setEditing({ ...editing, logo: event.target.value })} placeholder="https://..." /></label>
            <label className="admin-field full"><span>Mô tả</span><textarea rows={3} value={editing.description} onChange={(event) => setEditing({ ...editing, description: event.target.value })} /></label>
            <TaxonomySlugOptions slug={editing.slug} open={slugOptionsOpen} onToggle={() => setSlugOptionsOpen(!slugOptionsOpen)} onChange={(slug) => { setAutoSlug(false); setEditing({ ...editing, slug }); }} />
            {error && <p className="admin-form-error" role="alert">{error}</p>}
            <div className="admin-modal-actions"><button type="button" className="admin-button" onClick={() => setEditing(null)}>Hủy</button><button type="submit" className="admin-button primary">Lưu thương hiệu</button></div>
          </form>
        </Modal>
      )}
      {confirm && <ConfirmModal title={confirm.active ? "Ẩn thương hiệu?" : "Hiện thương hiệu?"} message={confirm.active ? `Thương hiệu “${confirm.name}” sẽ được ẩn khỏi các lựa chọn mới. Sản phẩm hiện tại không bị xóa.` : `Thương hiệu “${confirm.name}” sẽ được hiển thị lại.`} onClose={() => setConfirm(null)} onConfirm={() => { toggleBrand(confirm.id); setConfirm(null); }} confirmLabel={confirm.active ? "Ẩn thương hiệu" : "Hiện thương hiệu"} danger={confirm.active} />}
    </>
  );
}

interface PriceEdit { product: AdminProduct; sku: AdminSku }
interface StockEdit { product: AdminProduct; sku: AdminSku }
export function ProductsPage() {
  const { products, categories, brands, updateProductStatus, updateSkuPrice, adjustStock } = useAdminStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState(""); const [kind, setKind] = useState("all"); const [category, setCategory] = useState("all"); const [brand, setBrand] = useState("all"); const [status, setStatus] = useState("all");
  const [priceEdit, setPriceEdit] = useState<PriceEdit | null>(null); const [stockEdit, setStockEdit] = useState<StockEdit | null>(null); const [confirm, setConfirm] = useState<AdminProduct | null>(null); const [discontinueConfirm, setDiscontinueConfirm] = useState<AdminProduct | null>(null);
  const visible = products.filter((product) => {
    const phrase = `${product.name} ${product.slug} ${product.variants.map((sku) => sku.sku).join(" ")}`.toLowerCase();
    return phrase.includes(query.toLowerCase()) && (kind === "all" || product.kind === kind) && (category === "all" || product.categoryId === category) && (brand === "all" || product.brandId === brand) && (status === "all" || product.status === status);
  });
  return <>
    <PageHeader title="Sản phẩm" description="Quản lý mẫu xe, phụ kiện, phiên bản SKU, giá bán và tồn kho." action={<button className="admin-button primary" onClick={() => navigate("/admin/products/new")}><AdminIcon name="plus" /> Thêm sản phẩm</button>} />
    <div className="admin-card admin-list-card"><div className="admin-toolbar product-filters"><SearchBox value={query} onChange={setQuery} placeholder="Tìm tên sản phẩm hoặc SKU..." /><SelectFilter label="Loại" value={kind} onChange={setKind}><option value="all">Tất cả loại</option><option value="BIKE">Xe đạp</option><option value="ACCESSORY">Phụ kiện</option></SelectFilter><SelectFilter label="Danh mục" value={category} onChange={setCategory}><option value="all">Tất cả danh mục</option>{categories.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectFilter><SelectFilter label="Thương hiệu" value={brand} onChange={setBrand}><option value="all">Tất cả hãng</option>{brands.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</SelectFilter><SelectFilter label="Trạng thái" value={status} onChange={setStatus}><option value="all">Tất cả</option><option value="ACTIVE">Đang bán</option><option value="DRAFT">Bản nháp</option><option value="HIDDEN">Đang ẩn</option><option value="DISCONTINUED">Ngừng bán</option></SelectFilter><span className="admin-result-count">{visible.length} mẫu</span></div><div className="admin-table-wrap"><table className="admin-table product-table"><thead><tr><th>Sản phẩm</th><th>Phân loại</th><th>SKU</th><th>Giá bán</th><th className="numeric">Tồn khả dụng</th><th>Trạng thái</th><th className="align-right">Thao tác</th></tr></thead><tbody>{visible.map((product) => { const stock = productStock(product); return <tr key={product.id}><td><div className="admin-item-cell product-cell">{productImage(product) ? <img src={productImage(product)} alt="" /> : <span className="admin-thumb-placeholder"><AdminIcon name="bike" /></span>}<div><strong>{product.name}</strong><small>{product.model || product.slug}</small></div></div></td><td><span>{kindLabel(product.kind)}</span><small className="admin-subline">{categories.find((item) => item.id === product.categoryId)?.name ?? "Chưa phân loại"}</small></td><td><strong>{productSkuCount(product)}</strong><small className="admin-subline">phiên bản</small></td><td><strong>{productPriceRange(product)}</strong><button className="admin-inline-action" disabled={!product.variants.length} title={!product.variants.length ? "Sản phẩm chưa có SKU" : "Chỉnh giá một phiên bản SKU"} onClick={() => product.variants[0] && setPriceEdit({ product, sku: product.variants[0] })}>Chỉnh giá nhanh</button></td><td className="numeric"><strong>{stock}</strong><button className="admin-inline-action" disabled={!product.variants.length} title={!product.variants.length ? "Sản phẩm chưa có SKU" : "Điều chỉnh tồn của một SKU"} onClick={() => product.variants[0] && setStockEdit({ product, sku: product.variants[0] })}>Điều chỉnh kho</button></td><td><StatusBadge value={product.status} />{stock === 0 && <small className="admin-subline">Hết hàng</small>}</td><td><div className="admin-row-actions"><button className="admin-icon-button" aria-label={`Sửa ${product.name}`} onClick={() => navigate(`/admin/products/${product.id}`)}><AdminIcon name="edit" /></button>{(product.status === "ACTIVE" || product.status === "HIDDEN") && <><button className="admin-icon-button" aria-label={product.status === "ACTIVE" ? `Ẩn ${product.name}` : `Hiện ${product.name}`} onClick={() => setConfirm(product)}><AdminIcon name="eye" /></button><button className="admin-icon-button danger-icon" aria-label={`Ngừng bán ${product.name}`} title="Ngừng bán" onClick={() => setDiscontinueConfirm(product)}><AdminIcon name="stop" /></button></>}</div></td></tr>; })}</tbody></table>{visible.length === 0 && <EmptyState title="Không tìm thấy sản phẩm" description="Thử thay đổi bộ lọc hoặc tạo sản phẩm mới." action={<button className="admin-button primary" onClick={() => navigate("/admin/products/new")}>Thêm sản phẩm</button>} />}</div></div>
    {priceEdit && <PriceDialog edit={priceEdit} onClose={() => setPriceEdit(null)} onSave={(skuId, price, sale, start, end) => { updateSkuPrice(priceEdit.product.id, skuId, price, sale, start, end); setPriceEdit(null); }} />}
    {stockEdit && <StockDialog edit={stockEdit} onClose={() => setStockEdit(null)} onSave={(skuId, direction, amount, reason) => { adjustStock(stockEdit.product.id, skuId, direction, amount, reason); setStockEdit(null); }} />}
    {confirm && <ConfirmModal title={confirm.status === "ACTIVE" ? "Ẩn sản phẩm?" : "Hiển thị sản phẩm?"} message={confirm.status === "ACTIVE" ? `Sản phẩm “${confirm.name}” sẽ được ẩn khỏi cửa hàng. Dữ liệu và lịch sử đơn hàng được giữ nguyên.` : `Sản phẩm “${confirm.name}” sẽ được đưa về trạng thái đang bán.`} onClose={() => setConfirm(null)} onConfirm={() => { updateProductStatus(confirm.id, confirm.status === "ACTIVE" ? "HIDDEN" : "ACTIVE"); setConfirm(null); }} confirmLabel={confirm.status === "ACTIVE" ? "Ẩn sản phẩm" : "Hiển thị"} danger={confirm.status === "ACTIVE"} />}
    {discontinueConfirm && <ConfirmModal title="Ngừng bán sản phẩm?" message={`Sản phẩm “${discontinueConfirm.name}” sẽ chuyển sang trạng thái ngừng bán. SKU, giá, đơn hàng cũ và số tồn được giữ nguyên; đây không phải thao tác xóa.`} onClose={() => setDiscontinueConfirm(null)} onConfirm={() => { updateProductStatus(discontinueConfirm.id, "DISCONTINUED"); setDiscontinueConfirm(null); }} confirmLabel="Ngừng bán" danger />}
  </>;
}
function PriceDialog({ edit, onClose, onSave }: { edit: PriceEdit; onClose: () => void; onSave: (skuId: string, price: number, sale?: number, start?: string, end?: string) => void }) {
  const [skuId, setSkuId] = useState(edit.sku.id);
  const selectedSku = edit.product.variants.find((item) => item.id === skuId) ?? edit.sku;
  const [price, setPrice] = useState(String(selectedSku.listPrice));
  const [sale, setSale] = useState(selectedSku.salePrice ? String(selectedSku.salePrice) : "");
  const [scheduled, setScheduled] = useState(Boolean(selectedSku.saleStart || selectedSku.saleEnd));
  const [start, setStart] = useState(selectedSku.saleStart?.slice(0, 16) ?? "");
  const [end, setEnd] = useState(selectedSku.saleEnd?.slice(0, 16) ?? "");
  const [error, setError] = useState("");
  function selectSku(nextId: string) {
    const nextSku = edit.product.variants.find((item) => item.id === nextId);
    if (!nextSku) return;
    setSkuId(nextId); setPrice(String(nextSku.listPrice)); setSale(nextSku.salePrice ? String(nextSku.salePrice) : "");
    setScheduled(Boolean(nextSku.saleStart || nextSku.saleEnd)); setStart(nextSku.saleStart?.slice(0, 16) ?? ""); setEnd(nextSku.saleEnd?.slice(0, 16) ?? ""); setError("");
  }
  function submit(event: FormEvent) {
    event.preventDefault(); const list = Number(price); const discount = sale ? Number(sale) : undefined;
    if (!Number.isSafeInteger(list) || list <= 0) { setError("Giá niêm yết phải là số nguyên dương."); return; }
    if (discount !== undefined && (!Number.isSafeInteger(discount) || discount <= 0 || discount >= list)) { setError("Giá giảm phải lớn hơn 0 và thấp hơn giá niêm yết."); return; }
    if (discount && scheduled && (!start || !end || Date.parse(start) >= Date.parse(end))) { setError("Cần nhập đủ thời điểm và thời gian bắt đầu phải trước kết thúc."); return; }
    onSave(skuId, list, discount, discount && scheduled ? new Date(start).toISOString() : undefined, discount && scheduled ? new Date(end).toISOString() : undefined);
  }
  return <Modal title="Chỉnh giá SKU" description="Chọn chính xác phiên bản trước khi lưu giá." onClose={onClose}><form className="admin-form" onSubmit={submit}>
    <label className="admin-field full"><span>SKU cần chỉnh *</span><select value={skuId} onChange={(event) => selectSku(event.target.value)}>{edit.product.variants.map((sku) => <option key={sku.id} value={sku.id}>{sku.sku} · {[sku.color, sku.size].filter(Boolean).join(" / ") || "Mặc định"}</option>)}</select></label>
    <div className="admin-selected-sku"><strong>{edit.product.name}</strong><span>{selectedSku.sku} · {[selectedSku.color, selectedSku.size].filter(Boolean).join(" / ") || "Mặc định"}</span></div>
    <label className="admin-field full"><span>Giá niêm yết (VND) *</span><input type="number" min="1" step="1" value={price} onChange={(event) => setPrice(event.target.value)} required /></label>
    <label className="admin-field full"><span>Giá giảm (VND)</span><input type="number" min="1" step="1" value={sale} onChange={(event) => setSale(event.target.value)} placeholder="Để trống nếu không giảm" /></label>
    {sale && <><label className="admin-check full"><input type="checkbox" checked={scheduled} onChange={(event) => setScheduled(event.target.checked)} /> Đặt lịch giảm giá</label>{scheduled && <><label className="admin-field"><span>Bắt đầu *</span><input type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required /></label><label className="admin-field"><span>Kết thúc *</span><input type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} required /></label></>}</>}
    {error && <p className="admin-form-error" role="alert">{error}</p>}<div className="admin-modal-actions"><button type="button" className="admin-button" onClick={onClose}>Hủy</button><button className="admin-button primary">Lưu giá</button></div>
  </form></Modal>;
}
function StockDialog({ edit, onClose, onSave }: { edit: StockEdit; onClose: () => void; onSave: (skuId: string, direction: "INCREASE" | "DECREASE", amount: number, reason: string) => void }) {
  const [skuId, setSkuId] = useState(edit.sku.id);
  const selectedSku = edit.product.variants.find((item) => item.id === skuId) ?? edit.sku;
  const [direction, setDirection] = useState<"INCREASE" | "DECREASE">("INCREASE"); const [quantity, setQuantity] = useState("1"); const [reason, setReason] = useState(""); const [error, setError] = useState("");
  const amount = Number(quantity); const nextOnHand = selectedSku.stockOnHand + (direction === "INCREASE" ? amount : -amount); const nextAvailable = nextOnHand - selectedSku.reserved;
  function submit(event: FormEvent) { event.preventDefault(); if (!Number.isSafeInteger(amount) || amount < 1) { setError("Số lượng phải là số nguyên dương."); return; } if (!reason.trim()) { setError("Vui lòng nhập lý do điều chỉnh."); return; } if (nextOnHand < selectedSku.reserved) { setError("Không thể giảm tồn thực xuống dưới số lượng đang giữ."); return; } onSave(skuId, direction, amount, reason.trim()); }
  return <Modal title="Điều chỉnh tồn kho" description="Số lượng đang giữ chỉ được xem, không thể sửa trực tiếp." onClose={onClose}><form className="admin-form" onSubmit={submit}>
    <label className="admin-field full"><span>SKU cần điều chỉnh *</span><select value={skuId} onChange={(event) => { setSkuId(event.target.value); setError(""); }}>{edit.product.variants.map((sku) => <option key={sku.id} value={sku.id}>{sku.sku} · {[sku.color, sku.size].filter(Boolean).join(" / ") || "Mặc định"}</option>)}</select></label>
    <div className="admin-selected-sku"><strong>{edit.product.name}</strong><span>{selectedSku.sku}</span></div>
    <div className="admin-stock-current"><div><small>Tồn thực</small><strong>{selectedSku.stockOnHand}</strong></div><div><small>Đang giữ</small><strong>{selectedSku.reserved}</strong></div><div><small>Khả dụng</small><strong>{availableStock(selectedSku)}</strong></div></div>
    <label className="admin-field full"><span>Loại điều chỉnh</span><select value={direction} onChange={(event) => setDirection(event.target.value as "INCREASE" | "DECREASE")}><option value="INCREASE">Tăng tồn</option><option value="DECREASE">Giảm tồn</option></select></label>
    <label className="admin-field full"><span>Số lượng *</span><input type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label><label className="admin-field full"><span>Lý do *</span><input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ví dụ: Nhập hàng từ nhà cung cấp" /></label>
    <div className="admin-stock-preview full"><span>Tồn thực sau điều chỉnh <strong>{Number.isFinite(nextOnHand) ? nextOnHand : "—"}</strong></span><span>Khả dụng dự kiến <strong>{Number.isFinite(nextAvailable) ? nextAvailable : "—"}</strong></span></div>
    {error && <p className="admin-form-error" role="alert">{error}</p>}<div className="admin-modal-actions"><button type="button" className="admin-button" onClick={onClose}>Hủy</button><button className="admin-button primary">Xác nhận điều chỉnh</button></div>
  </form></Modal>;
}

const orderStatusLabels: Record<string, string> = {
  PENDING_PAYMENT: "Chờ thanh toán", CONFIRMED: "Đã xác nhận", PREPARING: "Đang chuẩn bị", SHIPPING: "Đang giao", COMPLETED: "Hoàn thành", CANCELLED: "Đã hủy", EXPIRED: "Hết hạn",
};
const paymentStatusLabels: Record<string, string> = {
  CREATING: "Đang tạo phiên", PENDING: "Chờ thanh toán", PROCESSING: "Đang xử lý", SUCCEEDED: "Đã thu", FAILED: "Thất bại", EXPIRED: "Hết hạn", CANCELLED: "Đã hủy", REVIEW_REQUIRED: "Cần đối soát",
};
export function OrdersPage() {
  const { orders } = useAdminStore();
  const [query, setQuery] = useState(""); const [status, setStatus] = useState("all"); const [payment, setPayment] = useState("all"); const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const visible = [...orders].filter((order) => `${order.number} ${order.recipient.full_name} ${order.email}`.toLowerCase().includes(query.toLowerCase()) && (status === "all" || order.status === status) && (payment === "all" || order.payment_status === payment) && (!from || order.created_at.slice(0, 10) >= from) && (!to || order.created_at.slice(0, 10) <= to)).sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return <>
    <PageHeader title="Đơn hàng" description="Theo dõi tiến trình xử lý, khoản thu và thông báo email." />
    <div className="admin-card admin-list-card"><div className="admin-toolbar order-filters"><SearchBox value={query} onChange={setQuery} placeholder="Tìm mã đơn hoặc khách hàng..." /><SelectFilter label="Trạng thái đơn" value={status} onChange={setStatus}><option value="all">Tất cả đơn</option>{Object.entries(orderStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SelectFilter><SelectFilter label="Thanh toán" value={payment} onChange={setPayment}><option value="all">Tất cả thanh toán</option>{Object.entries(paymentStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</SelectFilter><span className="admin-filter-dates"><label>Từ <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label><label>Đến <input type="date" min={from || undefined} value={to} onChange={(event) => setTo(event.target.value)} /></label></span><span className="admin-result-count">{visible.length} đơn hàng</span></div><div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>Mã đơn / Ngày đặt</th><th>Khách hàng</th><th className="numeric">Tổng tiền</th><th>Trạng thái đơn</th><th>Thanh toán</th><th>Cảnh báo</th><th className="align-right">Chi tiết</th></tr></thead><tbody>{visible.map((order) => <tr key={order.id}><td><Link className="admin-code-link" to={`/admin/orders/${order.id}`}>{order.number}</Link><small>{formatDate(order.created_at)}</small></td><td><strong>{order.recipient.full_name}</strong><small>{order.email}</small></td><td className="numeric"><strong>{formatVnd(order.total)}</strong></td><td><StatusBadge value={order.status} /></td><td><StatusBadge value={order.payment_status} /></td><td>{order.payment_status === "REVIEW_REQUIRED" || order.reconciliationRequested ? <span className="admin-warning-text"><AdminIcon name="alert" size={14} /> Cần đối soát</span> : order.emails.some((email) => email.status === "FAILED") ? <span className="admin-muted-text">Email lỗi</span> : "—"}</td><td className="align-right"><Link className="admin-button small" to={`/admin/orders/${order.id}`}>Xem đơn <AdminIcon name="chevron" size={14} /></Link></td></tr>)}</tbody></table>{visible.length === 0 && <EmptyState title="Không tìm thấy đơn hàng" description="Thử thay đổi từ khóa, ngày đặt hoặc trạng thái." />}</div></div>
  </>;
}

export function OrderDetailPage() {
  const { id = "" } = useParams();
  const { orders, advanceOrder, cancelOrder, requestReconciliation, appendEmail } = useAdminStore();
  const order = orders.find((item) => item.id === id);
  const [cancelOpen, setCancelOpen] = useState(false); const [reason, setReason] = useState(""); const [error, setError] = useState("");
  if (!order) return <div className="admin-empty"><h2>Không tìm thấy đơn hàng</h2><p>Đơn hàng không tồn tại trong dữ liệu mẫu.</p><Link to="/admin/orders" className="admin-button primary">Quay lại đơn hàng</Link></div>;
  const orderId = order.id;
  const next = nextOrderStatus(order.status);
  const canCancel = order.status === "PENDING_PAYMENT" && order.cancel_eligible && order.payment_status !== "SUCCEEDED" && order.payment_status !== "CANCELLED" && order.payment_status !== "EXPIRED" && !order.cancel_pending;
  const canReconcile = order.payment_status === "REVIEW_REQUIRED" || order.payment_status === "PROCESSING" || order.reconciliationRequested;
  const canAdvance = Boolean(next) && order.payment_status === "SUCCEEDED" && !order.cancel_pending;
  function submitCancel(event: FormEvent) { event.preventDefault(); if (!reason.trim()) { setError("Vui lòng nhập lý do yêu cầu hủy."); return; } cancelOrder(orderId, reason.trim()); setCancelOpen(false); }
  return <>
    <PageHeader eyebrow="ĐƠN HÀNG / CHI TIẾT" title={order.number} description={`Đặt lúc ${formatDate(order.created_at)} · ${order.recipient.full_name}`} action={<Link className="admin-button" to="/admin/orders"><AdminIcon name="back" size={16} /> Danh sách đơn</Link>} />
    <div className="admin-order-summary"><div><span>Trạng thái đơn</span><StatusBadge value={order.status} /></div><div><span>Thanh toán</span><StatusBadge value={order.payment_status} /></div><div><span>Tổng tiền tại thời điểm đặt</span><strong className="admin-order-total">{formatVnd(order.total)}</strong></div><div className="admin-order-actions">{canAdvance && next && <button className="admin-button primary" onClick={() => { if (window.confirm(`Chuyển đơn sang trạng thái “${orderStatusLabels[next]}”?`)) advanceOrder(order.id, next); }}>{next === "PREPARING" ? "Bắt đầu chuẩn bị" : next === "SHIPPING" ? "Bắt đầu giao hàng" : "Xác nhận hoàn thành"}</button>}{canCancel && <button className="admin-button danger-outline" onClick={() => { setCancelOpen(true); setReason(""); }}>Yêu cầu hủy đơn</button>}{canReconcile && !order.reconciliationRequested && <button className="admin-button" onClick={() => requestReconciliation(order.id)}>Gửi yêu cầu đối soát</button>}</div></div>
    {order.cancel_pending && <div className="admin-callout warning"><AdminIcon name="clock" /> Yêu cầu hủy đang chờ đối soát. Chưa thể xác nhận đơn đã hủy.</div>}
    <div className="admin-order-grid"><div className="admin-order-main"><section className="admin-card"><div className="admin-card-heading"><div><h2>Sản phẩm trong đơn</h2><p>Ảnh, SKU và đơn giá được chụp tại thời điểm đặt hàng.</p></div></div><div className="admin-order-lines">{order.items.map((item) => <div className="admin-order-line" key={item.variant_id}><img src={item.image} alt="" /><div className="admin-order-product"><strong>{item.product_name}</strong><small>{item.sku} · {[item.color, item.size].filter(Boolean).join(" / ") || "Phiên bản mặc định"}</small><small>Số lượng: {item.quantity}</small></div><div className="admin-order-line-price"><strong>{formatVnd(item.unit_price)}</strong><small>Thành tiền: {formatVnd(item.line_total)}</small></div></div>)}</div><div className="admin-order-totals"><div><span>Tạm tính</span><strong>{formatVnd(order.subtotal)}</strong></div><div><span>Phí giao hàng</span><strong>{formatVnd(order.shipping_fee)}</strong></div><div className="grand"><span>Tổng cộng</span><strong>{formatVnd(order.total)}</strong></div></div></section>
      <section className="admin-card"><div className="admin-card-heading"><div><h2>Lịch sử xử lý</h2><p>Thời điểm hiển thị theo múi giờ Việt Nam.</p></div></div><div className="admin-timeline">{order.history.map((entry, index) => <div className="admin-timeline-item" key={`${entry.status}-${index}`}><span className="admin-timeline-dot" /><div><strong>{orderStatusLabels[entry.status] ?? entry.status}</strong><small>{formatDate(entry.at)} · {entry.actor ?? "Chưa rõ người thực hiện"}</small>{entry.reason && <p>Lý do: {entry.reason}</p>}</div></div>)}</div></section>
      <section className="admin-card"><div className="admin-card-heading"><div><h2>Lịch sử thanh toán</h2><p>Mỗi lần thử được hiển thị riêng; không tự đánh dấu đã thu.</p></div><span className="admin-count-pill">{order.payments.length} lần thử</span></div><div className="admin-table-wrap"><table className="admin-table compact"><thead><tr><th>Mã giao dịch</th><th>Thời điểm</th><th className="numeric">Số tiền</th><th>Kết quả</th></tr></thead><tbody>{order.payments.map((payment) => <tr key={payment.id}><td><strong>{payment.reference}</strong></td><td>{formatDate(payment.createdAt)}</td><td className="numeric">{formatVnd(payment.amount)}</td><td><StatusBadge value={payment.status} /></td></tr>)}</tbody></table></div>{canReconcile && <div className="admin-callout warning"><AdminIcon name="alert" /> Có giao dịch cần kiểm tra. Yêu cầu đối soát không đồng nghĩa với xác nhận đã thu.</div>}</section>
      </div><aside className="admin-order-side"><section className="admin-card"><div className="admin-card-heading"><div><h2>Thông tin nhận hàng</h2></div></div><dl className="admin-detail-list"><div><dt>Người nhận</dt><dd>{order.recipient.full_name}</dd></div><div><dt>Điện thoại</dt><dd>{order.recipient.phone}</dd></div><div><dt>Email</dt><dd>{order.email}</dd></div><div><dt>Địa chỉ</dt><dd>{[order.shipping_address.street_address, order.shipping_address.ward, order.shipping_address.province].filter(Boolean).join(", ")}</dd></div><div><dt>Ghi chú</dt><dd>{order.shipping_address.note || "Không có"}</dd></div></dl></section>
      <section className="admin-card"><div className="admin-card-heading"><div><h2>Email thông báo</h2><p>Nhà cung cấp tiếp nhận không đồng nghĩa thư đã đến hộp thư.</p></div><span className="admin-count-pill">{order.emails.length} lần gửi</span></div><div className="admin-email-list">{order.emails.map((email) => <div className="admin-email-entry" key={email.id}><span className={`admin-email-icon ${email.status === "FAILED" ? "failed" : ""}`}><AdminIcon name="message" size={17} /></span><div><strong>{email.recipient}</strong><small>{formatDate(email.createdAt)} · {email.provider}</small><StatusBadge value={email.status} />{(email.status === "FAILED" || email.status === "UNKNOWN") && <button className="admin-inline-action" onClick={() => appendEmail(order.id, { id: crypto.randomUUID(), recipient: order.email, createdAt: new Date().toISOString(), status: "QUEUED", provider: "Mailtrap Sandbox" })}>Ghi nhận gửi lại</button>}</div></div>)}</div></section></aside></div>
    {cancelOpen && <Modal title="Yêu cầu hủy đơn" description="Không thể hủy đơn đã thu thành công. Trường hợp đang xử lý thanh toán sẽ chuyển sang chờ đối soát." onClose={() => setCancelOpen(false)}><form className="admin-form" onSubmit={submitCancel}><label className="admin-field full"><span>Lý do hủy *</span><textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Nhập lý do yêu cầu hủy đơn..." /></label>{error && <p className="admin-form-error" role="alert">{error}</p>}<div className="admin-modal-actions"><button type="button" className="admin-button" onClick={() => setCancelOpen(false)}>Quay lại</button><button className="admin-button danger">Gửi yêu cầu hủy</button></div></form></Modal>}
  </>;
}

interface ChatRow { cells: string[] }
interface ChatMessage { id: string; role: "assistant" | "user"; text: string; columns?: string[]; rows?: ChatRow[]; timestamp: string; error?: boolean }
export function AssistantPage() {
  const { products, orders, categories } = useAdminStore();
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: "welcome", role: "assistant", text: "Xin chào! Tôi có thể tra cứu catalog, tồn kho, đơn hàng và tổng thu từ dữ liệu mẫu quản trị. Tôi chỉ cung cấp thông tin, không thực hiện thay đổi dữ liệu.", timestamp: new Date().toISOString() }]);
  const [input, setInput] = useState(""); const [pending, setPending] = useState(false); const [retryText, setRetryText] = useState("");
  function buildAnswer(question: string): Omit<ChatMessage, "id" | "role" | "timestamp"> {
    const lower = question.toLowerCase();
    if (lower.includes("mô phỏng lỗi") || lower.includes("timeout")) return { text: "Dịch vụ tra cứu mẫu đang phản hồi chậm. Dữ liệu chưa được xác nhận, vui lòng thử lại.", error: true };
    if (lower.includes("đối soát") || lower.includes("bất thường")) {
      const flagged = orders.filter((order) => order.payment_status === "REVIEW_REQUIRED" || order.reconciliationRequested);
      return { text: flagged.length ? `Có ${flagged.length} đơn cần đối soát. Đây là trạng thái cần kiểm tra, không phải khoản thu đã xác nhận.` : "Hiện không có đơn nào được đánh dấu cần đối soát.", columns: ["Mã đơn", "Trạng thái", "Số tiền"], rows: flagged.map((order) => ({ cells: [order.number, paymentStatusLabels[order.payment_status], formatVnd(order.total)] })) };
    }
    if (lower.includes("tồn") || lower.includes("kho") || lower.includes("sắp hết")) {
      const stockRows = products.flatMap((product) => product.variants.map((sku) => ({ product, sku, available: availableStock(sku) }))).filter((item) => item.available <= 3);
      return { text: `Có ${stockRows.length} SKU đang hết hàng hoặc còn không quá 3 sản phẩm khả dụng. Số khả dụng được tính bằng tồn thực trừ lượng đang giữ.`, columns: ["Sản phẩm", "SKU", "Khả dụng"], rows: stockRows.slice(0, 8).map((item) => ({ cells: [item.product.name, item.sku.sku, String(item.available)] })) };
    }
    if (lower.includes("doanh thu") || lower.includes("tổng thu") || lower.includes("đơn hàng")) {
      const now = new Date();
      let periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      let periodLabel = "tháng này";
      if (lower.includes("hôm nay")) { periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()); periodLabel = "hôm nay"; }
      else if (lower.includes("tuần này")) { periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7); periodLabel = "tuần này"; }
      else if (lower.includes("tháng này")) periodLabel = "tháng này";
      const paid = orders.filter((order) => order.payment_status === "SUCCEEDED" && Boolean(order.paid_at) && !["CANCELLED", "EXPIRED"].includes(order.status) && Date.parse(order.paid_at ?? "") >= periodStart.getTime() && Date.parse(order.paid_at ?? "") <= now.getTime());
      return { text: `Trong ${periodLabel}, có ${paid.length} đơn đã thu hợp lệ, tổng thu ${formatVnd(getPaidRevenue(paid))}. Mỗi đơn chỉ được tính một lần dù có nhiều lần thử thanh toán.`, columns: ["Mã đơn", "Thời điểm thu", "Tổng tiền"], rows: paid.slice(0, 8).map((order) => ({ cells: [order.number, order.paid_at ? formatDate(order.paid_at) : "—", formatVnd(order.total)] })) };
    }
    if (lower.includes("danh mục")) return { text: `Hiện có ${categories.filter((item) => item.active).length} danh mục đang hiển thị.`, columns: ["Danh mục", "Loại", "Trạng thái"], rows: categories.map((item) => ({ cells: [item.name, kindLabel(item.kind), item.active ? "Đang hiển thị" : "Đang ẩn"] })) };
    const found = products.filter((product) => `${product.name} ${product.slug} ${product.variants.map((sku) => sku.sku).join(" ")}`.toLowerCase().includes(lower));
    if (found.length) return { text: `Tìm thấy ${found.length} mẫu phù hợp với nội dung tra cứu.`, columns: ["Sản phẩm", "SKU", "Giá hiệu lực", "Khả dụng"], rows: found.flatMap((product) => product.variants.map((sku) => ({ cells: [product.name, sku.sku, formatVnd(effectiveSkuPrice(sku)), String(availableStock(sku))] }))).slice(0, 8) };
    return { text: "Tôi chưa tìm thấy dữ liệu phù hợp. Bạn có thể hỏi về sản phẩm, SKU, tồn kho, đơn hàng, đối soát hoặc tổng thu." };
  }
  function sendQuestion(value = input) {
    const question = value.trim(); if (!question || pending) return;
    setMessages((current) => [...current, { id: crypto.randomUUID(), role: "user", text: question, timestamp: new Date().toISOString() }]); setInput(""); setPending(true); setRetryText(question);
    window.setTimeout(() => { const answer = buildAnswer(question); setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", ...answer, timestamp: new Date().toISOString() }]); setPending(false); }, 350);
  }
  return <>
    <PageHeader title="Trợ lý AI" description="Tra cứu thông tin quản trị bằng câu hỏi tự nhiên. Chế độ hiện tại dùng phản hồi mẫu local." />
    <div className="admin-assistant-layout"><div className="admin-assistant-main"><div className="admin-assistant-heading"><div className="admin-assistant-avatar"><AdminIcon name="chat" size={20} /></div><div><strong>VeloAxis Assistant</strong><small><span className="admin-live-dot" /> Đang sẵn sàng · Chỉ đọc dữ liệu</small></div><span className="admin-readonly-pill">Tra cứu</span></div><div className="admin-chat-scroll" aria-live="polite">{messages.map((message) => <div className={`admin-chat-message ${message.role}`} key={message.id}><div className="admin-chat-avatar">{message.role === "assistant" ? <AdminIcon name="chat" size={16} /> : "A"}</div><div className="admin-chat-bubble"><p>{message.text}</p>{message.error && <button className="admin-inline-action" onClick={() => sendQuestion(retryText)}>Thử lại</button>}{message.columns && message.rows && message.rows.length > 0 && <div className="admin-chat-table-wrap"><table className="admin-chat-table"><thead><tr>{message.columns.map((column) => <th key={column}>{column}</th>)}</tr></thead><tbody>{message.rows.map((row, index) => <tr key={index}>{row.cells.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody></table></div>}{message.columns && message.rows?.length === 0 && <div className="admin-chat-empty">Không có dữ liệu phù hợp trong mẫu hiện tại.</div>}<time>{formatDate(message.timestamp)}</time></div></div>)}{pending && <div className="admin-chat-message assistant"><div className="admin-chat-avatar"><AdminIcon name="chat" size={16} /></div><div className="admin-chat-bubble"><span className="admin-typing"><i /><i /><i /></span><small>Đang tra cứu...</small></div></div>}</div><form className="admin-chat-composer" onSubmit={(event) => { event.preventDefault(); sendQuestion(); }}><input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Hỏi về sản phẩm, tồn kho, đơn hàng..." aria-label="Nhập câu hỏi" /><button className="admin-button primary" disabled={!input.trim() || pending}><span>Gửi</span><AdminIcon name="chevron" size={16} /></button></form></div><aside className="admin-card admin-assistant-aside"><div className="admin-card-heading"><div><h2>Câu hỏi gợi ý</h2><p>Chọn một câu hỏi để bắt đầu.</p></div></div><div className="admin-suggestions">{["Sản phẩm nào sắp hết hàng?", "Có bao nhiêu đơn cần đối soát?", "Tổng thu hợp lệ hiện tại là bao nhiêu?", "Tra cứu xe VeloAxis R1", "Cho tôi xem các danh mục"].map((question) => <button key={question} onClick={() => sendQuestion(question)} disabled={pending}><span>{question}</span><AdminIcon name="chevron" size={15} /></button>)}<button onClick={() => sendQuestion("Mô phỏng lỗi timeout để kiểm tra thử lại")} disabled={pending}><span>Kiểm tra trạng thái lỗi và thử lại</span><AdminIcon name="refresh" size={15} /></button></div><div className="admin-readonly-note"><AdminIcon name="eye" size={16} /><p>Trợ lý chỉ đọc dữ liệu mẫu. Không thể sửa sản phẩm, thay đổi tồn kho, xử lý đơn hoặc gửi email.</p></div></aside></div>
  </>;
}
