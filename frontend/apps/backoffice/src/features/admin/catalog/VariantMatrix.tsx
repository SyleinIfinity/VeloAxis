import { useState } from "react";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import { Field, formText, SaveForm, responseData } from "./adminCatalog";
import {
  normalizedOptions,
  positivePrice,
  skuCombinations,
} from "./catalogPolicy";
import type { Product } from "./ProductEditor";
import {
  ProductDraftSection,
  useProductDraft,
  useProductWorkspace,
} from "./productDrafts";

type Draft = ReturnType<typeof skuCombinations>[number] & { key: string };
function DraftRow({
  row,
  product,
  remove,
  onDirty,
}: {
  row: Draft;
  product: Product;
  remove: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const [created, setCreated] = useState<string>();
  const draft = useProductDraft();
  const workspace = useProductWorkspace();
  const key = normalizedOptions(row.color, row.size, row.options);
  const existing = product.variants.find((v) => v.option_key === key);
  return (
    <article className="catalog-gallery-row">
      <div className="catalog-between">
        <strong>
          {row.color || "Không màu"} · {row.size || "Mặc định"}
          {Object.entries(row.options).map(([k, v]) => " · " + k + ": " + v)}
        </strong>
        {!created && (
          <button
            className="admin-button"
            type="button"
            disabled={workspace.saving}
            onClick={remove}
          >
            Bỏ tổ hợp
          </button>
        )}
      </div>
      {existing && draft?.dirty && !created && (
        <p role="alert">
          Máy chủ đã có SKU {existing.sku} cho tổ hợp này. Không gửi tạo trùng.
        </p>
      )}
      {created || (existing && !draft?.dirty) ? (
        <p role="status">
          Đã có SKU {created ?? existing?.sku}. Không gửi tạo lần nữa.
        </p>
      ) : (
        <SaveForm
          label="Lưu SKU này"
          onDirty={onDirty}
          disabled={!!existing}
          onSaved={(result) => setCreated((result as { sku: string }).sku)}
          save={async (form) => {
            const sku = formText(form, "sku"),
              barcode = formText(form, "barcode") || null,
              list_price = Number(formText(form, "price")),
              initial_stock = Number(formText(form, "stock"));
            if (
              !sku ||
              !positivePrice(list_price) ||
              !Number.isSafeInteger(initial_stock) ||
              initial_stock < 0 ||
              initial_stock > 2147483647
            )
              throw new Error("Kiểm tra mã, giá và tồn ban đầu.");
            // Read server state before each independent row; a previous row may have succeeded.
            const latest = await responseData(
              api.GET("/api/v1/admin/products/{id}", {
                params: { path: { id: product.id } },
              }),
            );
            if (
              latest.variants.some(
                (v) =>
                  v.sku.toLowerCase() === sku.toLowerCase() ||
                  v.option_key === key ||
                  (!!barcode && v.barcode === barcode),
              )
            )
              throw new Error(
                "SKU, mã vạch hoặc tổ hợp đã tồn tại. Tải lại danh sách trước khi tiếp tục.",
              );
            const result = await responseData(
              api.POST("/api/v1/admin/products/{id}/variants", {
                headers,
                params: { path: { id: product.id } },
                body: {
                  sku,
                  barcode,
                  color: row.color,
                  size: row.size,
                  option_values: row.options,
                  list_price,
                  initial_stock,
                  status: "ACTIVE",
                  specs: {},
                },
              }),
            );
            return result;
          }}
        >
          <Field label="Mã SKU">
            <input name="sku" required maxLength={80} />
          </Field>
          <Field label="Mã vạch">
            <input name="barcode" maxLength={32} />
          </Field>
          <Field label="Giá niêm yết (VND)">
            <input
              type="number"
              name="price"
              min={1}
              max={Number.MAX_SAFE_INTEGER}
              step={1}
              required
            />
          </Field>
          <Field label="Tồn ban đầu">
            <input
              type="number"
              name="stock"
              min={0}
              max={2147483647}
              step={1}
              defaultValue={0}
              required
            />
          </Field>
        </SaveForm>
      )}
    </article>
  );
}
export function VariantMatrix({
  product,
  onDirty,
}: {
  product: Product;
  onDirty: (section: string, dirty: boolean) => void;
}) {
  const workspace = useProductWorkspace();
  const [colors, setColors] = useState(""),
    [sizes, setSizes] = useState(""),
    [optionName, setOptionName] = useState(""),
    [optionValues, setOptionValues] = useState("");
  const [rows, setRows] = useState<Draft[]>([]);
  const [error, setError] = useState("");
  return (
    <details className="catalog-sku">
      <summary>Tạo nhiều tổ hợp SKU</summary>
      <p>
        Nhập các giá trị cách nhau bằng dấu phẩy, bỏ tổ hợp không bán rồi lưu
        từng dòng. Không tự gửi hàng loạt.
      </p>
      <div className="catalog-filter-grid">
        <Field label="Danh sách màu">
          <input
            value={colors}
            onChange={(e) => {
              setColors(e.target.value);
              onDirty("matrix/setup", true);
            }}
            placeholder="Đen, Trắng"
          />
        </Field>
        <Field label="Danh sách cỡ">
          <input
            value={sizes}
            onChange={(e) => {
              setSizes(e.target.value);
              onDirty("matrix/setup", true);
            }}
            placeholder="S, M, L"
          />
        </Field>
        <Field label="Tên tùy chọn">
          <input
            value={optionName}
            onChange={(e) => {
              setOptionName(e.target.value);
              onDirty("matrix/setup", true);
            }}
            placeholder="Dung tích"
          />
        </Field>
        <Field label="Giá trị tùy chọn">
          <input
            value={optionValues}
            onChange={(e) => {
              setOptionValues(e.target.value);
              onDirty("matrix/setup", true);
            }}
            placeholder="650ml, 800ml"
          />
        </Field>
      </div>
      <button
        type="button"
        className="admin-button"
        disabled={workspace.saving}
        onClick={() => {
          if (rows.length && !window.confirm("Thay danh sách tổ hợp chưa lưu?"))
            return;
          try {
            const next = skuCombinations(
              colors,
              sizes,
              optionName,
              optionValues,
            ).map((row) => ({ ...row, key: crypto.randomUUID() }));
            rows.forEach((row) => onDirty("matrix/" + row.key, false));
            next.forEach((row) => {
              const existing = product.variants.some(
                (v) =>
                  v.option_key ===
                  normalizedOptions(row.color, row.size, row.options),
              );
              onDirty("matrix/" + row.key, !existing);
            });
            setRows(next);
            setError("");
            onDirty("matrix/setup", false);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Không tạo được tổ hợp.");
          }
        }}
      >
        Tạo tổ hợp
      </button>
      {error && <p role="alert">{error}</p>}
      {rows.map((row) => {
        const existing = product.variants.find(
          (v) =>
            v.option_key ===
            normalizedOptions(row.color, row.size, row.options),
        );
        return (
          <ProductDraftSection
            key={row.key}
            section={"matrix/" + row.key}
            label={
              "Tổ hợp " +
              (row.color || "Không màu") +
              "/" +
              (row.size || "Mặc định")
            }
            snapshot={{ "SKU hiện có": existing?.sku ?? null }}
            initialDirty={!existing}
            resetOnSave={false}
          >
            {(change) => (
              <DraftRow
                row={row}
                product={product}
                onDirty={change}
                remove={() => {
                  onDirty("matrix/" + row.key, false);
                  setRows((old) => old.filter((x) => x.key !== row.key));
                }}
              />
            )}
          </ProductDraftSection>
        );
      })}
    </details>
  );
}
