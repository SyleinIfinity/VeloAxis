import { useState } from "react";
import { ProductImage } from "@veloaxis/ui/ProductImage";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import {
  Field,
  formNumber,
  formText,
  QueryError,
  responseData,
  SaveForm,
  useTaxonomy,
} from "../../features/admin/catalog/adminCatalog";
import {
  PageHeader,
  StatusBadge,
  formatVnd,
} from "../../features/admin/components/AdminUI";

type Models = components["schemas"];
type Product = Models["AdminProduct"];
type Variant = Models["AdminVariant"];
type ImageAssignment = Models["ImageAssignment"];

const statuses = {
  DRAFT: "Bản nháp",
  ACTIVE: "Đang bán",
  HIDDEN: "Đã ẩn",
  DISCONTINUED: "Ngừng bán",
} as const;
const limit = 20;

function productPrice(product: Product) {
  const prices = product.variants.map((variant) => variant.list_price);
  if (!prices.length) return "Chưa có giá";
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max ? formatVnd(min) : `${formatVnd(min)} – ${formatVnd(max)}`;
}

export function CatalogProducts() {
  const [params, setParams] = useSearchParams();
  const taxonomy = useTaxonomy();
  const rawPage = Number(params.get("page"));
  const page = Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1;
  const filter = (key: string) => params.get(key) || undefined;
  const kind = filter("kind") as Product["kind"] | undefined;
  const status = filter("status") as Product["status"] | undefined;
  const products = useQuery({
    queryKey: ["admin-catalog", "list", params.toString()],
    queryFn: ({ signal }) =>
      responseData(
        api.GET("/api/v1/admin/products", {
          signal,
          params: {
            query: {
              q: filter("q"),
              kind,
              status,
              category_id: filter("category_id"),
              brand_id: filter("brand_id"),
              page,
              page_size: limit,
            },
          },
        }),
      ),
  });
  function change(name: string, value: string) {
    const next = new URLSearchParams(params);
    next.delete("page");
    if (value) next.set(name, value);
    else next.delete(name);
    setParams(next, { replace: name === "q" });
  }

  return (
    <>
      <PageHeader
        title="Sản phẩm"
        description=""
        action={
          <Link to="/admin/products/new" className="admin-button primary">
            Thêm sản phẩm
          </Link>
        }
      />
      <section className="admin-card">
        <div className="catalog-admin-fields">
          <Field label="Tìm theo tên hoặc SKU">
            <input
              type="search"
              value={filter("q") ?? ""}
              onChange={(event) => change("q", event.target.value)}
            />
          </Field>
          <Field label="Trạng thái">
            <select
              value={status ?? ""}
              onChange={(event) => change("status", event.target.value)}
            >
              <option value="">Tất cả</option>
              {Object.entries(statuses).map(([key, value]) => (
                <option key={key} value={key}>
                  {value}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Loại">
            <select
              value={kind ?? ""}
              onChange={(event) => change("kind", event.target.value)}
            >
              <option value="">Tất cả</option>
              <option value="BIKE">Xe đạp</option>
              <option value="ACCESSORY">Phụ kiện</option>
            </select>
          </Field>
          <Field label="Danh mục">
            <select
              value={filter("category_id") ?? ""}
              onChange={(event) => change("category_id", event.target.value)}
            >
              <option value="">Tất cả</option>
              {taxonomy.data?.categories.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Thương hiệu">
            <select
              value={filter("brand_id") ?? ""}
              onChange={(event) => change("brand_id", event.target.value)}
            >
              <option value="">Tất cả</option>
              {taxonomy.data?.brands.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {taxonomy.isError && (
          <QueryError
            error={taxonomy.error}
            retry={() => void taxonomy.refetch()}
          />
        )}
        {products.isPending ? (
          <p role="status">Đang tải sản phẩm…</p>
        ) : products.isError ? (
          <QueryError
            error={products.error}
            retry={() => void products.refetch()}
          />
        ) : (
          <>
            {products.data.items.length ? (
              <ul className="catalog-admin-entries">
                {products.data.items.map((product) => (
                  <li key={product.id}>
                    <Link
                      className="catalog-admin-product-link"
                      to={encodeURIComponent(product.id)}
                    >
                      <ProductImage
                        src={
                          product.status === "ACTIVE"
                            ? (product.images[0]?.url ?? "")
                            : ""
                        }
                        alt=""
                      />
                      {product.name}
                    </Link>
                    <span>{productPrice(product)}</span>
                    <StatusBadge value={product.status} />
                    <span>
                      {product.sku_count} SKU · Khả dụng {product.available}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p>Không tìm thấy sản phẩm.</p>
            )}
            {products.data.pages > 1 && (
              <nav aria-label="Phân trang">
                <button
                  className="admin-button"
                  disabled={products.data.page === 1}
                  onClick={() => change("page", String(products.data.page - 1))}
                >
                  Trang trước
                </button>
                <span>
                  {" "}
                  {products.data.page}/{products.data.pages}{" "}
                </span>
                <button
                  className="admin-button"
                  disabled={products.data.page === products.data.pages}
                  onClick={() => change("page", String(products.data.page + 1))}
                >
                  Trang sau
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </>
  );
}

function VariantEditor({
  product,
  variant,
  expanded,
}: {
  product: Product;
  variant?: Variant;
  expanded?: boolean;
}) {
  const [stockKey, setStockKey] = useState(() => crypto.randomUUID());
  const [formKey, setFormKey] = useState(0);
  async function save(form: FormData) {
    const body = {
      sku: formText(form, "sku"),
      list_price: Number(formText(form, "price")),
      color: formText(form, "color"),
      size: formText(form, "size"),
      specs: JSON.parse(formText(form, "specs")),
      option_values: JSON.parse(formText(form, "options")),
      status: formText(form, "status") as Variant["status"],
    };
    if (variant)
      return responseData(
        api.PATCH("/api/v1/admin/variants/{id}", {
          headers,
          params: { path: { id: variant.id } },
          body: { ...body, version: variant.version },
        }),
      );
    return responseData(
      api.POST("/api/v1/admin/products/{id}/variants", {
        headers,
        params: { path: { id: product.id } },
        body: { ...body, initial_stock: 0 },
      }),
    );
  }
  return (
    <details className="admin-card" open={expanded}>
      <summary>
        {variant
          ? `${variant.sku} · ${formatVnd(variant.list_price)}`
          : "Thêm SKU"}
      </summary>
      <SaveForm
        key={variant?.version ?? formKey}
        label={variant ? "Lưu SKU" : "Thêm SKU"}
        save={save}
        onSaved={() => {
          if (!variant) setFormKey((key) => key + 1);
        }}
      >
        <Field label="Mã SKU">
          <input name="sku" required defaultValue={variant?.sku} />
        </Field>
        <Field label="Màu">
          <input name="color" defaultValue={variant?.color} />
        </Field>
        <Field label="Cỡ">
          <input name="size" defaultValue={variant?.size} />
        </Field>
        <Field label="Giá niêm yết (VND)">
          <input
            name="price"
            type="number"
            min="1"
            step="1"
            required
            defaultValue={variant?.list_price}
          />
        </Field>
        <Field label="Trạng thái SKU">
          <select name="status" defaultValue={variant?.status ?? "ACTIVE"}>
            {(["ACTIVE", "HIDDEN", "DISCONTINUED"] as const).map((status) => (
              <option key={status} value={status}>
                {statuses[status]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Thông số SKU (JSON)">
          <textarea
            name="specs"
            defaultValue={JSON.stringify(variant?.specs ?? {})}
          />
        </Field>
        <Field label="Tùy chọn SKU (JSON)">
          <textarea
            name="options"
            defaultValue={JSON.stringify(variant?.option_values ?? {})}
          />
        </Field>
      </SaveForm>
      {variant && (
        <>
          <p>
            Tồn thực {variant.on_hand} · Đang giữ {variant.reserved} · Khả dụng{" "}
            {variant.available}
          </p>
          <SaveForm
            label="Điều chỉnh tồn"
            onSaved={() => setStockKey(crypto.randomUUID())}
            save={(form) =>
              responseData(
                api.POST("/api/v1/admin/variants/{id}/stock-adjustments", {
                  headers,
                  params: { path: { id: variant.id } },
                  body: {
                    delta_on_hand: Number(formText(form, "delta")),
                    reason: formText(form, "reason"),
                    idempotency_key: stockKey,
                  },
                }),
              )
            }
          >
            <Field label="Số lượng điều chỉnh (+/−)">
              <input name="delta" type="number" step="1" required />
            </Field>
            <Field label="Lý do">
              <input name="reason" required />
            </Field>
          </SaveForm>
        </>
      )}
    </details>
  );
}

function ProductImages({ product }: { product: Product }) {
  const [images, setImages] = useState<(ImageAssignment & { key: string })[]>(
    () =>
      product.images.map((image) => ({
        key: image.asset_id,
        asset_id: image.asset_id,
        variant_id: image.variant_id,
        sort_order: image.sort_order,
        is_primary: image.is_primary,
        alt_text: image.alt_text ?? "",
      })),
  );
  function update(index: number, patch: Partial<ImageAssignment>) {
    setImages((current) =>
      current.map((image, item) =>
        item === index ? { ...image, ...patch } : image,
      ),
    );
  }
  return (
    <details className="admin-card">
      <summary>Ảnh sản phẩm ({images.length})</summary>
      <SaveForm
        label="Lưu danh sách ảnh"
        save={() =>
          responseData(
            api.PUT("/api/v1/admin/products/{id}/images", {
              headers,
              params: { path: { id: product.id } },
              body: {
                version: product.version,
                images: images.map(
                  ({
                    asset_id,
                    variant_id,
                    sort_order,
                    is_primary,
                    alt_text,
                  }) => ({
                    asset_id,
                    variant_id,
                    sort_order,
                    is_primary,
                    alt_text,
                  }),
                ),
              },
            }),
          )
        }
      >
        {images.map((image, index) => (
          <div className="admin-card" key={image.key}>
            <Field label="ID ảnh">
              <input
                required
                value={image.asset_id}
                onChange={(event) =>
                  update(index, { asset_id: event.target.value })
                }
              />
            </Field>
            <Field label="Mô tả ảnh">
              <input
                value={image.alt_text}
                onChange={(event) =>
                  update(index, { alt_text: event.target.value })
                }
              />
            </Field>
            <Field label="Thứ tự">
              <input
                type="number"
                min="0"
                value={image.sort_order}
                onChange={(event) =>
                  update(index, { sort_order: Number(event.target.value) })
                }
              />
            </Field>
            <Field label="SKU">
              <select
                value={image.variant_id ?? ""}
                onChange={(event) =>
                  update(index, { variant_id: event.target.value || null })
                }
              >
                <option value="">Mọi SKU</option>
                {product.variants.map((variant) => (
                  <option key={variant.id} value={variant.id}>
                    {variant.sku}
                  </option>
                ))}
              </select>
            </Field>
            <label>
              <input
                type="checkbox"
                checked={image.is_primary}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setImages((current) =>
                    current.map((entry, item) => ({
                      ...entry,
                      is_primary: item === index && checked,
                    })),
                  );
                }}
              />{" "}
              Ảnh chính
            </label>
            <button
              className="admin-button"
              type="button"
              onClick={() =>
                setImages((current) =>
                  current.filter((_, item) => item !== index),
                )
              }
            >
              Bỏ ảnh
            </button>
          </div>
        ))}
        <button
          className="admin-button"
          type="button"
          onClick={() =>
            setImages((current) => [
              ...current,
              {
                key: crypto.randomUUID(),
                asset_id: "",
                sort_order: current.length,
                is_primary: false,
                alt_text: "",
              },
            ])
          }
        >
          Thêm ảnh
        </button>
      </SaveForm>
    </details>
  );
}

export function CatalogProductForm() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const taxonomy = useTaxonomy();
  const detail = useQuery({
    queryKey: ["admin-catalog", "detail", id],
    enabled: !!id,
    queryFn: ({ signal }) =>
      responseData(
        api.GET("/api/v1/admin/products/{id}", {
          signal,
          params: { path: { id: id! } },
        }),
      ),
  });
  const product = detail.data;
  if (taxonomy.isError)
    return (
      <QueryError
        error={taxonomy.error}
        retry={() => void taxonomy.refetch()}
      />
    );
  if (id && detail.isError)
    return (
      <QueryError error={detail.error} retry={() => void detail.refetch()} />
    );
  if (taxonomy.isPending || (id && detail.isPending))
    return <p role="status">Đang tải…</p>;
  const { categories, brands } = taxonomy.data;

  async function save(form: FormData) {
    const category = categories.find(
      (entry) => entry.id === formText(form, "category"),
    );
    if (!category) throw new Error("Hãy chọn danh mục.");
    const body = {
      name: formText(form, "name"),
      slug: formText(form, "slug"),
      category_id: category.id,
      brand_id: formText(form, "brand") || null,
      model_name: formText(form, "model") || null,
      model_year: formNumber(form, "year"),
      warranty_months: formNumber(form, "warranty"),
      short_description: formText(form, "short"),
      description: formText(form, "description"),
      specs: JSON.parse(formText(form, "specs")),
    };
    if (product)
      return responseData(
        api.PATCH("/api/v1/admin/products/{id}", {
          headers,
          params: { path: { id: product.id } },
          body: { ...body, version: product.version },
        }),
      );
    const created = await responseData(
      api.POST("/api/v1/admin/products", {
        headers,
        body: { ...body, kind: category.kind },
      }),
    );
    navigate("/admin/products/" + encodeURIComponent(created.id), {
      replace: true,
    });
  }

  return (
    <>
      <PageHeader
        title={product?.name ?? "Thêm sản phẩm"}
        description={product ? statuses[product.status] : "Bản nháp"}
        action={<Link to="/admin/products">Danh sách sản phẩm</Link>}
      />
      <section className="admin-card">
        <SaveForm
          key={product ? product.id + ":" + product.version : "new"}
          save={save}
          label={product ? "Lưu thông tin" : "Tạo bản nháp"}
        >
          <Field label="Tên sản phẩm">
            <input name="name" required defaultValue={product?.name} />
          </Field>
          <Field label="Slug">
            <input
              name="slug"
              required
              defaultValue={product?.slug}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
            />
          </Field>
          <Field label="Danh mục">
            <select
              name="category"
              defaultValue={product?.category ?? ""}
              required
            >
              <option value="">Chọn danh mục</option>
              {categories
                .filter((entry) => !product || entry.kind === product.kind)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.kind === "BIKE" ? "Xe đạp" : "Phụ kiện"} ·{" "}
                    {entry.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Thương hiệu">
            <select name="brand" defaultValue={product?.brand ?? ""}>
              <option value="">Chưa chọn</option>
              {brands.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Dòng sản phẩm">
            <input name="model" defaultValue={product?.model_name ?? ""} />
          </Field>
          <Field label="Năm">
            <input
              name="year"
              type="number"
              min="1900"
              max="9999"
              defaultValue={product?.model_year ?? ""}
            />
          </Field>
          <Field label="Bảo hành (tháng)">
            <input
              name="warranty"
              type="number"
              min="0"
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
            <textarea name="description" defaultValue={product?.description} />
          </Field>
          <Field label="Thông số (JSON)">
            <textarea
              name="specs"
              defaultValue={JSON.stringify(product?.specs ?? {})}
            />
          </Field>
        </SaveForm>
      </section>
      {product && (
        <>
          <h2>SKU và tồn kho</h2>
          {product.variants.map((variant) => (
            <VariantEditor
              key={variant.id}
              product={product}
              variant={variant}
              expanded={
                params.get("tab") === "stock" &&
                variant.id === params.get("sku")
                  ? true
                  : undefined
              }
            />
          ))}
          <VariantEditor product={product} />
          <ProductImages
            key={product.id + ":" + product.version}
            product={product}
          />
          {product.status !== "DISCONTINUED" && (
            <section className="admin-card">
              <h2>Trạng thái sản phẩm</h2>
              <SaveForm
                label="Đổi trạng thái"
                save={(form) => {
                  const paths = {
                    publish: "/api/v1/admin/products/{id}/publish",
                    hide: "/api/v1/admin/products/{id}/hide",
                    discontinue: "/api/v1/admin/products/{id}/discontinue",
                  } as const;
                  const action = formText(form, "action") as keyof typeof paths;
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
                  <select name="action" defaultValue="" required>
                    <option value="">Chọn thao tác</option>
                    {product.status !== "ACTIVE" && (
                      <option value="publish">Công khai</option>
                    )}
                    {product.status === "ACTIVE" && (
                      <option value="hide">Ẩn</option>
                    )}
                    <option value="discontinue">Ngừng bán</option>
                  </select>
                </Field>
              </SaveForm>
            </section>
          )}
        </>
      )}
    </>
  );
}
