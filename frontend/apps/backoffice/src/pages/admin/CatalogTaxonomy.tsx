import { useState } from "react";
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

type Taxon = components["schemas"]["Category"] | components["schemas"]["Brand"];

export function CatalogTaxonomy({ category }: { category: boolean }) {
  const taxonomy = useTaxonomy();
  const [selection, select] = useState<string>();
  const [search, setSearch] = useState("");
  const label = category ? "Danh mục" : "Thương hiệu";
  if (taxonomy.isPending) return <p role="status">Đang tải…</p>;
  if (taxonomy.isError)
    return (
      <QueryError
        error={taxonomy.error}
        retry={() => void taxonomy.refetch()}
      />
    );
  const entries: Taxon[] = category
    ? taxonomy.data.categories
    : taxonomy.data.brands;
  const visible = entries.filter((entry) =>
    entry.name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const current = entries.find((entry) => entry.id === selection);
  const cat = current && "kind" in current ? current : undefined;
  const brand = current && "country" in current ? current : undefined;

  async function save(form: FormData) {
    const common = {
      name: formText(form, "name"),
      slug: formText(form, "slug"),
      description: formText(form, "description"),
      is_active: form.has("active"),
    };
    if (category) {
      const body = {
        ...common,
        parent_id: formText(form, "parent") || null,
        cover: formText(form, "cover") || null,
        sort_order: Number(formText(form, "position")),
      };
      if (cat)
        return responseData(
          api.PATCH("/api/v1/admin/categories/{id}", {
            headers,
            params: { path: { id: cat.id } },
            body: { ...body, version: cat.version },
          }),
        );
      return responseData(
        api.POST("/api/v1/admin/categories", {
          headers,
          body: {
            ...body,
            kind: formText(form, "kind") === "ACCESSORY" ? "ACCESSORY" : "BIKE",
          },
        }),
      );
    }
    const body = {
      ...common,
      logo_asset_id: formText(form, "logo"),
      country: formText(form, "country") || null,
    };
    if (brand)
      return responseData(
        api.PATCH("/api/v1/admin/brands/{id}", {
          headers,
          params: { path: { id: brand.id } },
          body: { ...body, version: brand.version },
        }),
      );
    return responseData(api.POST("/api/v1/admin/brands", { headers, body }));
  }

  return (
    <>
      <PageHeader
        title={label}
        description=""
        action={
          <button
            className="admin-button primary"
            onClick={() => select("new")}
          >
            Thêm {label.toLowerCase()}
          </button>
        }
      />
      <section className="admin-card">
        <Field label="Tìm theo tên">
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </Field>
        {visible.length ? (
          <ul className="catalog-admin-entries">
            {visible.map((entry) => (
              <li key={entry.id}>
                <button
                  className="admin-button"
                  onClick={() => select(entry.id)}
                >
                  {entry.name}
                </button>
                <StatusBadge value={entry.is_active ? "ACTIVE" : "HIDDEN"} />
              </li>
            ))}
          </ul>
        ) : (
          <p>Không tìm thấy {label.toLowerCase()}.</p>
        )}
      </section>
      {selection && (
        <section className="admin-card">
          <h2>
            {current ? "Sửa" : "Thêm"} {label.toLowerCase()}
          </h2>
          <SaveForm
            key={selection + ":" + (current?.version ?? 0)}
            save={save}
            onSaved={() => select(undefined)}
            onClose={() => select(undefined)}
          >
            <Field label="Tên">
              <input name="name" required defaultValue={current?.name} />
            </Field>
            <Field label="Slug">
              <input
                name="slug"
                required
                defaultValue={current?.slug}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
              />
            </Field>
            {category ? (
              <>
                <Field label="Loại">
                  <select name="kind" defaultValue={cat?.kind} disabled={!!cat}>
                    <option value="BIKE">Xe đạp</option>
                    <option value="ACCESSORY">Phụ kiện</option>
                  </select>
                </Field>
                <Field label="Danh mục cha">
                  <select name="parent" defaultValue={cat?.parent_id ?? ""}>
                    <option value="">Không có</option>
                    {taxonomy.data.categories
                      .filter((entry) => entry.id !== cat?.id)
                      .map((entry) => (
                        <option key={entry.id} value={entry.id}>
                          {entry.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Ảnh bìa (ID asset)">
                  <input name="cover" defaultValue={cat?.cover ?? ""} />
                </Field>
                <Field label="Thứ tự">
                  <input
                    name="position"
                    type="number"
                    min="0"
                    step="1"
                    defaultValue={cat?.sort_order ?? 0}
                  />
                </Field>
              </>
            ) : (
              <>
                <Field label="Quốc gia">
                  <input name="country" defaultValue={brand?.country ?? ""} />
                </Field>
                <Field label="Logo (ID asset)">
                  <input
                    name="logo"
                    required
                    defaultValue={brand?.logo_asset_id ?? ""}
                  />
                </Field>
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
                name="active"
                type="checkbox"
                defaultChecked={current?.is_active ?? true}
              />{" "}
              Hiển thị
            </label>
          </SaveForm>
        </section>
      )}
    </>
  );
}
