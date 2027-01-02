import { useState, useEffect } from "react";
import { useSearchParams } from "react-router";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import {
  Field,
  formText,
  QueryError,
  responseData,
  SaveForm,
  useTaxonomy,
} from "../../features/admin/catalog/adminCatalog";
import {
  PageHeader,
  StatusBadge,
} from "../../features/admin/components/AdminUI";
import {
  AdminMasterDetail,
  useAdminList,
} from "../../features/admin/components/AdminMasterDetail";
import {
  categoryTree,
  descendants,
  parentChoices,
  slugify,
} from "../../features/admin/catalog/catalogPolicy";
import { AssetImage, MediaPicker } from "../../features/media/CatalogMedia";
import { useDraftNavigation } from "../../features/admin/components/useDraftNavigation";

type Category = components["schemas"]["Category"];
type Brand = components["schemas"]["Brand"];
type Taxon = Category | Brand;

function TaxonForm({
  current,
  category,
  categories,
  onSaved,
  onClose,
  onDirty,
}: {
  current?: Taxon;
  category: boolean;
  categories: Category[];
  onSaved: (id: string) => void;
  onClose: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const cat = current && "kind" in current ? current : undefined;
  const brand = current && "country" in current ? current : undefined;
  const [kind, setKind] = useState(cat?.kind ?? "BIKE");
  const [parent, setParent] = useState(cat?.parent_id ?? "");
  const [name, setName] = useState(current?.name ?? "");
  const [slug, setSlug] = useState(current?.slug ?? "");
  const [customSlug, setCustomSlug] = useState(!!current);
  const [asset, setAsset] = useState<string | null>(
    cat?.cover ?? brand?.logo_asset_id ?? null,
  );
  const [busyMedia, setBusyMedia] = useState(false);
  const label = category ? "danh mục" : "thương hiệu";
  const parents = parentChoices(categories, kind, cat?.id);
  const childCount = cat ? descendants(categories, cat.id).size - 1 : 0;
  async function save(form: FormData) {
    const common = {
      name: name.trim(),
      slug: slug.trim() || slugify(name),
      description: formText(form, "description"),
      is_active: form.has("active"),
    };
    if (!common.name || !common.slug)
      throw new Error("Nhập tên và đường dẫn hợp lệ.");
    if (category) {
      if (parent && !parents.some((x) => x.id === parent))
        throw new Error("Danh mục cha không hợp lệ.");
      const body = {
        ...common,
        parent_id: parent || null,
        sort_order: Number(formText(form, "position")),
        cover: asset,
      };
      const result = cat
        ? await responseData(
            api.PATCH("/api/v1/admin/categories/{id}", {
              headers,
              params: { path: { id: cat.id } },
              body: { ...body, version: cat.version },
            }),
          )
        : await responseData(
            api.POST("/api/v1/admin/categories", {
              headers,
              body: { ...body, kind },
            }),
          );
      onSaved(result.id);
    } else {
      if (!asset) throw new Error("Cần tải logo trước khi lưu thương hiệu.");
      const body = {
        ...common,
        country: formText(form, "country") || null,
        logo_asset_id: asset,
      };
      const result = brand
        ? await responseData(
            api.PATCH("/api/v1/admin/brands/{id}", {
              headers,
              params: { path: { id: brand.id } },
              body: { ...body, version: brand.version },
            }),
          )
        : await responseData(
            api.POST("/api/v1/admin/brands", { headers, body }),
          );
      onSaved(result.id);
    }
  }
  return (
    <section className="admin-card">
      <div className="admin-live-detail-nav">
        <button className="admin-button" onClick={onClose} type="button">
          ← Danh sách
        </button>
      </div>
      <h2>
        {current ? "Sửa" : "Thêm"} {label}
      </h2>
      <SaveForm
        save={save}
        onClose={onClose}
        onDirty={onDirty}
        disabled={busyMedia}
        confirm={(form) =>
          current?.is_active && !form.has("active")
            ? category
              ? "Ẩn " +
                current.name +
                " có thể làm ẩn cả " +
                childCount +
                " danh mục con và sản phẩm thuộc nhánh. Xác nhận?"
              : "Ẩn " +
                current.name +
                " không đồng nghĩa ngừng bán sản phẩm. Xác nhận?"
            : undefined
        }
      >
        <Field label="Tên">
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
        <Field label="Slug">
          <input
            required
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            maxLength={180}
            value={slug}
            onChange={(e) => {
              setCustomSlug(true);
              setSlug(e.target.value);
            }}
          />
        </Field>
        {category ? (
          <>
            <Field label="Loại">
              <select
                value={kind}
                disabled={!!cat}
                onChange={(e) => {
                  setKind(e.target.value as Category["kind"]);
                  setParent("");
                }}
              >
                <option value="BIKE">Xe đạp</option>
                <option value="ACCESSORY">Phụ kiện</option>
              </select>
            </Field>
            <Field label="Danh mục cha">
              <select
                value={parent}
                onChange={(e) => setParent(e.target.value)}
              >
                <option value="">Không có</option>
                {parents.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Thứ tự">
              <input
                type="number"
                name="position"
                min={0}
                max={2147483647}
                step={1}
                required
                defaultValue={cat?.sort_order ?? 0}
              />
            </Field>
            {cat ? (
              <MediaPicker
                purpose="CATEGORY"
                targetId={cat.id}
                value={asset}
                onBusy={setBusyMedia}
                onChange={(id) => {
                  setAsset(id);
                  onDirty(true);
                }}
              />
            ) : (
              <p className="catalog-note">
                Lưu danh mục trước để có mã đích, sau đó tải ảnh bìa ngang.
              </p>
            )}
          </>
        ) : (
          <>
            <Field label="Quốc gia">
              <input
                name="country"
                maxLength={100}
                defaultValue={brand?.country ?? ""}
              />
            </Field>
            <MediaPicker
              purpose="BRAND"
              targetId={brand?.id}
              square
              value={asset}
              removable={false}
              onBusy={setBusyMedia}
              onChange={(id) => {
                setAsset(id);
                onDirty(true);
              }}
            />
          </>
        )}
        <Field label="Mô tả">
          <textarea
            name="description"
            defaultValue={current?.description ?? ""}
          />
        </Field>
        <label>
          <input
            type="checkbox"
            name="active"
            defaultChecked={current?.is_active ?? true}
          />{" "}
          Hiển thị
        </label>
      </SaveForm>
    </section>
  );
}

export function CatalogTaxonomy() {
  const [params, setParams] = useSearchParams();
  const tabMemory = useAdminList("catalog-tab");
  const requested = params.get("tab");
  const category =
    (requested ?? tabMemory.state.selection ?? "categories") !== "brands";
  useEffect(() => {
    if (requested === "categories" || requested === "brands") {
      if (tabMemory.state.selection !== requested)
        tabMemory.update({ selection: requested });
    }
  }, [requested, tabMemory]);
  const key = category ? "categories" : "brands";
  const { state, update } = useAdminList("catalog-" + key);
  const taxonomy = useTaxonomy();
  const [dirty, setDirty] = useState(false);
  const [pendingSelection, setPendingSelection] = useState<string>();
  useEffect(() => {
    if (
      pendingSelection &&
      taxonomy.data &&
      [...taxonomy.data.categories, ...taxonomy.data.brands].some(
        (x) => x.id === pendingSelection,
      )
    ) {
      update({ selection: pendingSelection });
      setPendingSelection(undefined);
    }
  }, [taxonomy.data, pendingSelection, update]);
  const canLeave = useDraftNavigation(dirty);
  function open(id?: string) {
    if (state.selection === id) return;
    if (canLeave()) {
      setDirty(false);
      update({ selection: id });
    }
  }
  function tab(next: string) {
    if (key === next) return;
    if (canLeave()) {
      setDirty(false);
      tabMemory.update({ selection: next });
      setParams({ tab: next });
    }
  }
  const categories = taxonomy.data?.categories ?? [];
  const entries: Taxon[] = category
    ? categories
    : (taxonomy.data?.brands ?? []);
  const search = state.q.trim().toLocaleLowerCase("vi");
  const tree = category
    ? ["BIKE", "ACCESSORY"].flatMap((kind) =>
        categoryTree(categories.filter((row) => row.kind === kind)),
      )
    : entries.map((row) => ({ row, depth: 0 }));
  const visible = tree.filter(
    (x) => !search || x.row.name.toLocaleLowerCase("vi").includes(search),
  );
  const current = entries.find((x) => x.id === state.selection);
  const label = category ? "Danh mục" : "Thương hiệu";
  return (
    <>
      <PageHeader
        title="Danh mục & thương hiệu"
        description=""
        action={
          <button className="admin-button primary" onClick={() => open("new")}>
            Thêm {label.toLowerCase()}
          </button>
        }
      />
      <nav className="catalog-tabs" aria-label="Loại danh mục">
        <button
          className={"admin-button " + (category ? "primary" : "")}
          aria-pressed={category}
          onClick={() => tab("categories")}
        >
          Danh mục
        </button>
        <button
          className={"admin-button " + (!category ? "primary" : "")}
          aria-pressed={!category}
          onClick={() => tab("brands")}
        >
          Thương hiệu
        </button>
      </nav>
      <AdminMasterDetail
        listLabel={label}
        detailLabel="Biểu mẫu"
        listReady={taxonomy.isSuccess}
        detailOpen={!!state.selection}
        scroll={state.scroll}
        onScroll={(scroll) => update({ scroll })}
        list={
          <>
            <Field label="Tìm theo tên">
              <input
                type="search"
                value={state.q}
                onChange={(e) => update({ q: e.target.value, scroll: 0 })}
              />
            </Field>
            {taxonomy.isPending ? (
              <p role="status">Đang tải…</p>
            ) : taxonomy.isError ? (
              <QueryError
                error={taxonomy.error}
                retry={() => void taxonomy.refetch()}
              />
            ) : visible.length ? (
              <div className="catalog-tree">
                {visible.map(({ row, depth }) => (
                  <button
                    type="button"
                    key={row.id}
                    className={
                      "catalog-list-row" +
                      (state.selection === row.id ? " selected" : "")
                    }
                    onClick={() => open(row.id)}
                  >
                    <div
                      className="catalog-indent"
                      style={{ marginInlineStart: Math.min(depth, 5) * 8 }}
                    >
                      <AssetImage
                        assetId={"kind" in row ? row.cover : row.logo_asset_id}
                        square={"country" in row}
                        thumbnail
                      />
                    </div>
                    <div>
                      <strong>{row.name}</strong>
                      <small>
                        {"kind" in row
                          ? (row.kind === "BIKE" ? "Xe đạp" : "Phụ kiện") +
                            " · " +
                            row.category_code
                          : (row.country ?? "Chưa rõ quốc gia") +
                            " · " +
                            row.brand_code}
                      </small>
                      <StatusBadge
                        value={row.is_active ? "ACTIVE" : "HIDDEN"}
                      />
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p>Không tìm thấy {label.toLowerCase()}.</p>
            )}
          </>
        }
        detail={
          taxonomy.isSuccess && (current || state.selection === "new") ? (
            <TaxonForm
              key={
                key +
                ":" +
                state.selection +
                ":" +
                String(current?.version ?? 0)
              }
              current={current}
              category={category}
              categories={categories}
              onDirty={setDirty}
              onClose={() => {
                if (canLeave()) {
                  setDirty(false);
                  update({ selection: undefined });
                }
              }}
              onSaved={(id) => {
                setDirty(false);
                if (id !== state.selection) {
                  setPendingSelection(id);
                  update({ selection: id });
                }
              }}
            />
          ) : (
            <div className="admin-card admin-live-empty">
              <h2>Chọn {label.toLowerCase()}</h2>
              <p>Chọn một dòng hoặc thêm mới.</p>
            </div>
          )
        }
      />
    </>
  );
}
