import { useState } from "react";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { Link } from "react-router";
import {
  Field,
  formText,
  formNumber,
  responseData,
  SaveForm,
} from "./adminCatalog";
import { normalizeObject, slugify, validJson } from "./catalogPolicy";
import { SpecFields } from "./SpecFields";
import { StatusBadge } from "../components/AdminUI";
import { VariantMatrix } from "./VariantMatrix";
import { VariantEditor } from "./VariantEditor";
import { ProductGallery } from "./ProductGallery";
import {
  ProductDraftSection,
  ProductDraftWorkspace,
  informationSnapshot,
  gallerySnapshot,
  variantSnapshot,
} from "./productDrafts";

type Models = components["schemas"];
export type Product = Models["AdminProduct"];
export const productStatuses = {
  DRAFT: "Bản nháp",
  ACTIVE: "Đang bán",
  HIDDEN: "Đã ẩn",
  DISCONTINUED: "Ngừng bán",
} as const;
export const productKinds = { BIKE: "Xe đạp", ACCESSORY: "Phụ kiện" } as const;
type Taxonomy = { categories: Models["Category"][]; brands: Models["Brand"][] };

function ProductInformation({
  product,
  kind,
  taxonomy,
  onCreated,
  onDirty,
}: {
  product?: Product;
  kind: Product["kind"];
  taxonomy: Taxonomy;
  onCreated: (id: string) => void;
  onDirty: (dirty: boolean) => void;
}) {
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [customSlug, setCustomSlug] = useState(!!product);
  const [specs, setSpecs] = useState(() => normalizeObject(product?.specs));
  const [createdId, setCreatedId] = useState<string>();
  async function save(form: FormData) {
    if (!name.trim() || !slug.trim() || !validJson(specs))
      throw new Error("Kiểm tra tên, slug và giá trị thông số.");
    const categoryId = formText(form, "category") || null;
    if (
      categoryId &&
      !taxonomy.categories.some((c) => c.id === categoryId && c.kind === kind)
    )
      throw new Error("Chọn danh mục đúng loại.");
    const body: Models["ProductCreate"] = {
      name: name.trim(),
      slug: slug.trim(),
      kind,
      category_id: categoryId,
      brand_id: formText(form, "brand") || null,
      model_name: formText(form, "model") || null,
      model_year: formNumber(form, "year"),
      warranty_months: formNumber(form, "warranty"),
      short_description: formText(form, "short"),
      description: formText(form, "description"),
      specs,
    };
    if (product) {
      const { kind: productKind, ...patch } = body;
      // Keep kind immutable, preserve the existing slug unless explicitly edited.
      void productKind;
      return responseData(
        api.PATCH("/api/v1/admin/products/{id}", {
          headers,
          params: { path: { id: product.id } },
          body: { ...patch, version: product.version },
        }),
      );
    }
    if (createdId)
      throw new Error("Bản nháp đã được tạo. Mở bản nháp để tiếp tục.");
    const created = await responseData(
      api.POST("/api/v1/admin/products", { headers, body }),
    );
    setCreatedId(created.id);
    return created;
  }
  return (
    <section className="admin-card" id="product-info">
      <h2>Thông tin {productKinds[kind].toLowerCase()}</h2>
      <SaveForm
        save={save}
        label={product ? "Lưu thông tin" : "Tạo bản nháp"}
        onDirty={onDirty}
        onSaved={(result) => {
          if (!product) onCreated((result as Product).id);
        }}
        disabled={!!createdId}
      >
        <Field label="Tên sản phẩm">
          <input
            required
            maxLength={160}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!customSlug) setSlug(slugify(e.target.value));
            }}
          />
        </Field>
        <Field label="Đường dẫn (slug)">
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={180}
            value={slug}
            onChange={(e) => {
              setSlug(e.target.value);
              setCustomSlug(true);
            }}
          />
        </Field>
        <Field label="Danh mục">
          <select name="category" defaultValue={product?.category ?? ""}>
            <option value="">Chưa chọn</option>
            {taxonomy.categories
              .filter((c) => c.kind === kind)
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {!c.is_active ? " (đã ẩn)" : ""}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Thương hiệu">
          <select name="brand" defaultValue={product?.brand ?? ""}>
            <option value="">Chưa chọn</option>
            {taxonomy.brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
                {!b.is_active ? " (đã ẩn)" : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Dòng sản phẩm (model)">
          <input
            name="model"
            maxLength={120}
            defaultValue={product?.model_name ?? ""}
          />
        </Field>
        <Field label="Năm">
          <input
            name="year"
            type="number"
            min={1900}
            max={9999}
            step={1}
            defaultValue={product?.model_year ?? ""}
          />
        </Field>
        <Field label="Bảo hành (tháng)">
          <input
            name="warranty"
            type="number"
            min={0}
            max={2147483647}
            step={1}
            defaultValue={product?.warranty_months ?? ""}
          />
        </Field>
        <Field label="Mô tả ngắn">
          <input
            name="short"
            maxLength={500}
            defaultValue={product?.short_description ?? ""}
          />
        </Field>
        <Field label="Mô tả">
          <textarea
            name="description"
            defaultValue={product?.description ?? ""}
          />
        </Field>
        <SpecFields
          value={specs}
          change={(next) => {
            setSpecs(next);
            onDirty(true);
          }}
          title="Thông số kỹ thuật"
          kind={kind}
        />
      </SaveForm>
    </section>
  );
}

function Publication({
  product,
  taxonomy,
  hasUnpublishedChanges,
}: {
  product: Product;
  taxonomy: Taxonomy;
  hasUnpublishedChanges: boolean;
}) {
  const [action, setAction] = useState("");
  const missing: { text: string; id: string }[] = [];
  const category = taxonomy.categories.find((c) => c.id === product.category);
  // Ancestors may hide a branch even when the selected category is active.
  const seen = new Set<string>();
  let current = category;
  let categoryValid = !!current && current.kind === product.kind;
  while (current) {
    if (seen.has(current.id) || !current.is_active) {
      categoryValid = false;
      break;
    }
    seen.add(current.id);
    if (!current.parent_id) break;
    const parent = taxonomy.categories.find((c) => c.id === current?.parent_id);
    if (!parent) {
      categoryValid = false;
      break;
    }
    current = parent;
  }
  if (!categoryValid)
    missing.push({
      text: "Danh mục đúng loại và nhánh đang hiển thị",
      id: "product-info",
    });
  if (!product.description.trim())
    missing.push({ text: "Mô tả sản phẩm", id: "product-info" });
  if (!product.images.length)
    missing.push({ text: "Ảnh sản phẩm", id: "product-gallery" });
  if (!product.variants.some((v) => v.status === "ACTIVE" && v.list_price > 0))
    missing.push({ text: "SKU bán được, có giá hợp lệ", id: "product-skus" });
  const publishBlocked = hasUnpublishedChanges || missing.length > 0;
  const paths = {
    publish: "/api/v1/admin/products/{id}/publish",
    hide: "/api/v1/admin/products/{id}/hide",
    discontinue: "/api/v1/admin/products/{id}/discontinue",
  } as const;
  return (
    <section className="admin-card">
      <h2>Trạng thái sản phẩm</h2>
      <StatusBadge value={product.status} />
      {missing.length > 0 && (
        <div className="catalog-note">
          <strong>Cần hoàn thiện trước khi xuất bản</strong>
          <ul>
            {missing.map((item) => (
              <li key={item.text}>
                <button
                  className="catalog-text-action"
                  type="button"
                  onClick={() =>
                    document
                      .getElementById(item.id)
                      ?.scrollIntoView({ block: "start" })
                  }
                >
                  {item.text}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {hasUnpublishedChanges &&
        product.status !== "ACTIVE" &&
        product.status !== "DISCONTINUED" && (
          <p role="status">Lưu các thay đổi của sản phẩm trước khi xuất bản.</p>
        )}
      {product.status !== "DISCONTINUED" && (
        <SaveForm
          label="Đổi trạng thái"
          disabled={action === "publish" && publishBlocked}
          confirm={(form) =>
            "Xác nhận " +
            ({ publish: "xuất bản", hide: "ẩn", discontinue: "ngừng bán" }[
              formText(form, "action") as keyof typeof paths
            ] ?? "đổi trạng thái") +
            " " +
            product.name +
            " (" +
            product.product_code +
            ")?"
          }
          save={(form) => {
            const action = formText(form, "action") as keyof typeof paths;
            if (!paths[action]) throw new Error("Chọn thao tác.");
            return responseData(
              api.POST(paths[action], {
                headers,
                params: { path: { id: product.id } },
                body: { version: product.version },
              }),
            );
          }}
        >
          <Field label="Thao tác">
            <select
              required
              name="action"
              value={action}
              onChange={(event) => setAction(event.target.value)}
            >
              <option value="">Chọn thao tác</option>
              {product.status !== "ACTIVE" && (
                <option value="publish" disabled={publishBlocked}>
                  Xuất bản
                </option>
              )}
              {product.status === "ACTIVE" && <option value="hide">Ẩn</option>}
              <option value="discontinue">Ngừng bán</option>
            </select>
          </Field>
        </SaveForm>
      )}
      {product.status === "DISCONTINUED" && <p>Sản phẩm đã ngừng bán.</p>}
    </section>
  );
}

export function ProductEditor({
  product,
  taxonomy,
  onCreated,
  onBack,
  onDirty,
  onBusy,
  hasUnpublishedChanges,
  ready,
  reload,
}: {
  product?: Product;
  taxonomy: Taxonomy;
  onCreated: (id: string) => void;
  onBack: () => void;
  onDirty: (section: string, dirty: boolean) => void;
  onBusy: (busy: boolean) => void;
  hasUnpublishedChanges: boolean;
  ready: boolean;
  reload: () => Promise<void>;
}) {
  const [kind, setKind] = useState<Product["kind"] | undefined>(product?.kind);
  return (
    <ProductDraftWorkspace
      productId={product?.id}
      ready={ready}
      reload={reload}
      onDirty={onDirty}
      onBusy={onBusy}
    >
      <div className="admin-live-detail-nav">
        <button type="button" className="admin-button" onClick={onBack}>
          ← Danh sách
        </button>
      </div>
      {!kind ? (
        <section className="admin-card">
          <h2>Chọn loại sản phẩm</h2>
          <div className="catalog-kind-grid">
            {Object.entries(productKinds).map(([k, label]) => (
              <button
                type="button"
                key={k}
                className="admin-button"
                onClick={() => setKind(k as Product["kind"])}
              >
                <strong>{label}</strong>
                <small>
                  {k === "BIKE"
                    ? "Khung, bộ truyền động, phanh và bánh"
                    : "Chất liệu, kích thước, chuẩn gắn"}
                </small>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <>
          {product && (
            <section className="admin-card">
              <div className="catalog-between">
                <div>
                  <h2>{product.name}</h2>
                  <p>
                    {product.product_code} · {productKinds[product.kind]}
                  </p>
                </div>
                <StatusBadge value={product.status} />
              </div>
              <p>
                {product.sku_count} SKU · Tồn khả dụng {product.available}
              </p>
              {product.status === "ACTIVE" && (
                <Link to={"/admin/inventory"}>Tra cứu kho</Link>
              )}
            </section>
          )}
          <ProductDraftSection
            section="info"
            label="Thông tin sản phẩm"
            snapshot={informationSnapshot(product)}
          >
            {(change) => (
              <ProductInformation
                product={product}
                kind={kind}
                taxonomy={taxonomy}
                onCreated={onCreated}
                onDirty={change}
              />
            )}
          </ProductDraftSection>
          {product && (
            <>
              <section className="admin-card" id="product-skus">
                <h2>Biến thể / SKU</h2>
                <p>
                  Chỉnh giá và thông tin bán hàng tại đây. Thay đổi tồn ở trang
                  Kho.
                </p>
                {product.variants.map((v) => (
                  <ProductDraftSection
                    key={v.id}
                    section={"sku/" + v.id}
                    label={"SKU " + v.sku}
                    snapshot={variantSnapshot(v)}
                  >
                    {(change) => (
                      <VariantEditor
                        product={product}
                        variant={v}
                        onDirty={change}
                      />
                    )}
                  </ProductDraftSection>
                ))}
                <ProductDraftSection
                  section="sku/new"
                  label="SKU mới"
                  snapshot={{}}
                >
                  {(change) => (
                    <VariantEditor product={product} onDirty={change} />
                  )}
                </ProductDraftSection>
                <VariantMatrix product={product} onDirty={onDirty} />
              </section>
              <ProductDraftSection
                section="gallery"
                label="Thư viện ảnh"
                snapshot={gallerySnapshot(product)}
              >
                {(change) => (
                  <ProductGallery product={product} onDirty={change} />
                )}
              </ProductDraftSection>
              <ProductDraftSection
                section="publication"
                label="Trạng thái sản phẩm"
                snapshot={{ "Trạng thái": product.status }}
              >
                {() => (
                  <Publication
                    product={product}
                    taxonomy={taxonomy}
                    hasUnpublishedChanges={hasUnpublishedChanges}
                  />
                )}
              </ProductDraftSection>
            </>
          )}
        </>
      )}
    </ProductDraftWorkspace>
  );
}
