import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { api } from "@veloaxis/api-client";
import {
  Field,
  QueryError,
  responseData,
  useTaxonomy,
} from "../../features/admin/catalog/adminCatalog";
import {
  PageHeader,
  StatusBadge,
  formatVnd,
} from "../../features/admin/components/AdminUI";
import {
  AdminMasterDetail,
  Pagination,
  useAdminList,
  useDebouncedSearch,
} from "../../features/admin/components/AdminMasterDetail";
import { AssetImage } from "../../features/media/CatalogMedia";
import { useDraftNavigation } from "../../features/admin/components/useDraftNavigation";
import {
  ProductEditor,
  productKinds,
  productStatuses,
  type Product,
} from "../../features/admin/catalog/ProductEditor";

const size = 20;
function productPrice(product: Product) {
  const prices = product.variants.map((v) => v.list_price);
  if (!prices.length) return "Chưa có giá";
  const min = Math.min(...prices),
    max = Math.max(...prices);
  return min === max ? formatVnd(min) : formatVnd(min) + " – " + formatVnd(max);
}
export function CatalogProducts() {
  const { id } = useParams();
  return <ProductWorkspace key={id} id={id} />;
}

function ProductWorkspace({ id }: { id?: string }) {
  const navigate = useNavigate();
  const taxonomy = useTaxonomy();
  const { state, update } = useAdminList("products");
  // The editor is keyed by product ID; keep separate dirty sections within it.
  const [dirtySections, setDirtySections] = useState<Set<string>>(
    () => new Set(),
  );
  const [saving, setSaving] = useState(false);
  const canLeave = useDraftNavigation(dirtySections.size > 0, saving);
  function markDirty(section: string, dirty: boolean) {
    setDirtySections((old) => {
      if (old.has(section) === dirty) return old;
      const next = new Set(old);
      if (dirty) next.add(section);
      else next.delete(section);
      return next;
    });
  }
  const search = useDebouncedSearch(state.q);
  const list = useQuery({
    queryKey: [
      "admin-catalog",
      "list",
      search,
      state.kind,
      state.category,
      state.brand,
      state.status,
      state.page,
    ],
    queryFn: ({ signal }) =>
      responseData(
        api.GET("/api/v1/admin/products", {
          signal,
          params: {
            query: {
              q: search || undefined,
              kind: (state.kind as Product["kind"]) || undefined,
              status: (state.status as Product["status"]) || undefined,
              category_id: state.category || undefined,
              brand_id: state.brand || undefined,
              page: state.page,
              page_size: size,
            },
          },
        }),
      ),
  });
  const detail = useQuery({
    queryKey: ["admin-catalog", "detail", id],
    enabled: !!id && id !== "new",
    queryFn: ({ signal }) =>
      responseData(
        api.GET("/api/v1/admin/products/{id}", {
          signal,
          params: { path: { id: id! } },
        }),
      ),
  });
  function open(next?: string) {
    if (next === id || !canLeave()) return;
    navigate("/admin/products" + (next ? "/" + encodeURIComponent(next) : ""));
  }
  return (
    <>
      <PageHeader
        title="Sản phẩm"
        description=""
        action={
          <button className="admin-button primary" onClick={() => open("new")}>
            Thêm sản phẩm
          </button>
        }
      />
      <AdminMasterDetail
        detailOpen={!!id}
        listLabel="Danh sách sản phẩm"
        detailLabel="Chi tiết sản phẩm"
        listReady={list.isSuccess}
        scroll={state.scroll}
        onScroll={(scroll) => update({ scroll })}
        list={
          <>
            <Field label="Tìm theo tên, mã hoặc SKU">
              <input
                type="search"
                value={state.q}
                onChange={(e) =>
                  update({ q: e.target.value, page: 1, scroll: 0 })
                }
              />
            </Field>
            <div className="catalog-filter-grid">
              <Field label="Loại">
                <select
                  value={state.kind ?? ""}
                  onChange={(e) =>
                    update({
                      kind: e.target.value,
                      category: "",
                      page: 1,
                      scroll: 0,
                    })
                  }
                >
                  <option value="">Tất cả</option>
                  {Object.entries(productKinds).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Trạng thái">
                <select
                  value={state.status}
                  onChange={(e) =>
                    update({ status: e.target.value, page: 1, scroll: 0 })
                  }
                >
                  <option value="">Tất cả</option>
                  {Object.entries(productStatuses).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Danh mục">
                <select
                  value={state.category ?? ""}
                  onChange={(e) =>
                    update({ category: e.target.value, page: 1, scroll: 0 })
                  }
                >
                  <option value="">Tất cả</option>
                  {taxonomy.data?.categories
                    .filter((c) => !state.kind || c.kind === state.kind)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Thương hiệu">
                <select
                  value={state.brand ?? ""}
                  onChange={(e) =>
                    update({ brand: e.target.value, page: 1, scroll: 0 })
                  }
                >
                  <option value="">Tất cả</option>
                  {taxonomy.data?.brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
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
            {list.isPending ? (
              <p role="status">Đang tải sản phẩm…</p>
            ) : list.isError ? (
              <QueryError
                error={list.error}
                retry={() => void list.refetch()}
              />
            ) : (
              <>
                {list.data.items.length ? (
                  list.data.items.map((p) => (
                    <Link
                      className={
                        "catalog-list-row" + (id === p.id ? " selected" : "")
                      }
                      key={p.id}
                      to={"/admin/products/" + encodeURIComponent(p.id)}
                      aria-current={id === p.id ? "page" : undefined}
                    >
                      <AssetImage
                        assetId={
                          (
                            p.images.find((i) => i.is_primary) ??
                            p.images.find((i) => !i.variant_id) ??
                            p.images[0]
                          )?.asset_id
                        }
                        thumbnail
                      />
                      <div>
                        <strong>{p.name}</strong>
                        <small>
                          {p.product_code} · {productKinds[p.kind]}
                        </small>
                        <span>{productPrice(p)}</span>
                        <small>
                          {p.sku_count} SKU · Khả dụng {p.available}
                        </small>
                        <StatusBadge value={p.status} />
                      </div>
                    </Link>
                  ))
                ) : (
                  <p>
                    {search ||
                    state.status ||
                    state.kind ||
                    state.category ||
                    state.brand
                      ? "Không có sản phẩm khớp bộ lọc."
                      : "Chưa có sản phẩm."}
                  </p>
                )}
                <Pagination
                  page={state.page}
                  pageSize={size}
                  total={list.data.total}
                  onPage={(page) => update({ page, scroll: 0 })}
                />
              </>
            )}
          </>
        }
        detail={
          !id ? (
            <div className="admin-card admin-live-empty">
              <h2>Chọn sản phẩm</h2>
              <p>Thông tin, biến thể và ảnh hiển thị tại đây.</p>
            </div>
          ) : taxonomy.isPending || (id !== "new" && detail.isPending) ? (
            <p role="status">Đang tải…</p>
          ) : taxonomy.isError && !taxonomy.data ? (
            <QueryError
              error={taxonomy.error}
              retry={() => void taxonomy.refetch()}
            />
          ) : id !== "new" && detail.isError && !detail.data ? (
            <QueryError
              error={detail.error}
              retry={() => void detail.refetch()}
            />
          ) : (
            taxonomy.data && (
              <>
                {taxonomy.isError && (
                  <QueryError
                    error={taxonomy.error}
                    retry={() => void taxonomy.refetch()}
                  />
                )}
                {id !== "new" && detail.isError && (
                  <QueryError
                    error={detail.error}
                    retry={() => void detail.refetch()}
                  />
                )}
                <ProductEditor
                  product={id === "new" ? undefined : detail.data}
                  taxonomy={taxonomy.data}
                  onCreated={(created) => {
                    navigate("/admin/products/" + encodeURIComponent(created), {
                      replace: true,
                    });
                  }}
                  onBack={() => open()}
                  onDirty={markDirty}
                  onBusy={setSaving}
                  hasUnpublishedChanges={[...dirtySections].some(
                    (key) => key !== "publication",
                  )}
                  ready={
                    !taxonomy.isError &&
                    (id === "new" ||
                      (!!detail.data && !detail.isFetching && !detail.isError))
                  }
                  reload={async () => {
                    if (id !== "new")
                      await detail.refetch({
                        throwOnError: true,
                        cancelRefetch: true,
                      });
                  }}
                />
              </>
            )
          )
        }
      />
    </>
  );
}
