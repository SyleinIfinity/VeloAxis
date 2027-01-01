import { useState } from "react";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { Field, responseData, SaveForm } from "./adminCatalog";
import { imageAssignments } from "./catalogPolicy";
import { MediaPicker } from "../../media/CatalogMedia";
import type { Product } from "./ProductEditor";

type Row = components["schemas"]["ImageAssignment"] & { key: string };
export function ProductGallery({
  product,
  onDirty,
}: {
  product: Product;
  onDirty: (dirty: boolean) => void;
}) {
  const [images, setImages] = useState<Row[]>(() =>
    [...product.images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({
        key: i.asset_id,
        asset_id: i.asset_id,
        variant_id: i.variant_id,
        sort_order: i.sort_order,
        is_primary: i.is_primary,
        alt_text: i.alt_text ?? "",
      })),
  );
  const [busy, setBusy] = useState<string[]>([]);
  function patch(key: string, delta: Partial<Row>) {
    setImages((old) =>
      old.map((i) => (i.key === key ? { ...i, ...delta } : i)),
    );
    onDirty(true);
  }
  function move(index: number, delta: number) {
    setImages((old) => {
      const next = [...old];
      [next[index], next[index + delta]] = [next[index + delta], next[index]];
      return next;
    });
    onDirty(true);
  }
  return (
    <section className="admin-card" id="product-gallery">
      <h2>Thư viện ảnh ({images.length}/50)</h2>
      <SaveForm
        label="Lưu thư viện ảnh"
        onDirty={onDirty}
        disabled={busy.length > 0}
        confirm={() =>
          "Lưu toàn bộ thư viện ảnh của " +
          product.name +
          "? Ảnh bị gỡ chỉ được dọn bởi máy chủ."
        }
        save={() =>
          responseData(
            api.PUT("/api/v1/admin/products/{id}/images", {
              headers,
              params: { path: { id: product.id } },
              body: {
                version: product.version,
                images: imageAssignments(
                  images.map(
                    ({ asset_id, variant_id, is_primary, alt_text }) => ({
                      asset_id,
                      variant_id,
                      is_primary,
                      alt_text,
                    }),
                  ),
                ),
              },
            }),
          )
        }
      >
        {images.map((i, index) => (
          <div key={i.key} className="catalog-gallery-row">
            <div className="catalog-between">
              <strong>
                Ảnh {index + 1}
                {i.is_primary ? " · Ảnh chính" : ""}
              </strong>
              <div className="admin-live-actions">
                <button
                  type="button"
                  className="admin-button"
                  disabled={index === 0 || busy.length > 0}
                  onClick={() => move(index, -1)}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="admin-button"
                  disabled={index === images.length - 1 || busy.length > 0}
                  onClick={() => move(index, 1)}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="admin-button"
                  disabled={busy.length > 0}
                  onClick={() => {
                    setImages((old) => old.filter((x) => x.key !== i.key));
                    onDirty(true);
                  }}
                >
                  Bỏ ảnh
                </button>
              </div>
            </div>
            <Field label="Ảnh dùng cho">
              <select
                value={i.variant_id ?? ""}
                disabled={!!i.asset_id || busy.includes(i.key)}
                onChange={(e) =>
                  patch(i.key, { variant_id: e.target.value || null })
                }
              >
                <option value="">Mẫu sản phẩm</option>
                {product.variants.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.sku} · {v.color}/{v.size}
                  </option>
                ))}
              </select>
            </Field>
            <MediaPicker
              purpose="PRODUCT"
              targetId={i.variant_id ?? product.id}
              value={i.asset_id}
              removable={false}
              onChange={(id) => patch(i.key, { asset_id: id ?? "" })}
              onBusy={(value) =>
                setBusy((old) =>
                  value ? [...old, i.key] : old.filter((key) => key !== i.key),
                )
              }
            />
            <Field label="Mô tả ảnh">
              <input
                maxLength={255}
                value={i.alt_text ?? ""}
                onChange={(e) => patch(i.key, { alt_text: e.target.value })}
              />
            </Field>
            <label>
              <input
                type="checkbox"
                checked={!!i.is_primary}
                onChange={(e) => {
                  setImages((old) =>
                    old.map((x) => ({
                      ...x,
                      is_primary: x.key === i.key && e.target.checked,
                    })),
                  );
                  onDirty(true);
                }}
              />{" "}
              Ảnh chính
            </label>
          </div>
        ))}
        <button
          type="button"
          className="admin-button"
          disabled={images.length >= 50 || busy.length > 0}
          onClick={() => {
            setImages((old) => [
              ...old,
              {
                key: crypto.randomUUID(),
                asset_id: "",
                variant_id: null,
                is_primary: false,
                alt_text: "",
              },
            ]);
            onDirty(true);
          }}
        >
          Thêm ảnh
        </button>
      </SaveForm>
    </section>
  );
}
