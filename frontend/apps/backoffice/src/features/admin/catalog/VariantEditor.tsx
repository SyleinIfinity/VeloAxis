import { useState } from "react";
import { Link } from "react-router";
import { api, mutationHeaders as headers } from "@veloaxis/api-client";
import type { components } from "@veloaxis/api-client/schema";
import { Field, formText, responseData, SaveForm } from "./adminCatalog";
import {
  normalizeObject,
  normalizedOptions,
  positivePrice,
  validJson,
} from "./catalogPolicy";
import { SpecFields } from "./SpecFields";
import { StatusBadge, formatVnd } from "../components/AdminUI";
import type { Product } from "./ProductEditor";
type Variant = components["schemas"]["AdminVariant"];

export function VariantEditor({
  product,
  variant,
  onDirty,
}: {
  product: Product;
  variant?: Variant;
  onDirty: (dirty: boolean) => void;
}) {
  const [specs, setSpecs] = useState(() => normalizeObject(variant?.specs));
  const [options, setOptions] = useState(() =>
    normalizeObject(variant?.option_values),
  );
  const [saved, setSaved] = useState(false);
  async function save(form: FormData) {
    const sku = formText(form, "sku"),
      barcode = formText(form, "barcode") || null;
    const price = Number(formText(form, "price")),
      color = formText(form, "color"),
      size = formText(form, "size");
    if (
      !sku ||
      !positivePrice(price) ||
      !validJson(specs) ||
      !validJson(options)
    )
      throw new Error(
        "Mã SKU, giá nguyên dương và thông số hợp lệ là bắt buộc.",
      );
    const others = product.variants.filter((v) => v.id !== variant?.id);
    if (others.some((v) => v.sku.toLowerCase() === sku.toLowerCase()))
      throw new Error("SKU đã tồn tại trong mẫu.");
    if (barcode && others.some((v) => v.barcode === barcode))
      throw new Error("Mã vạch đã tồn tại trong mẫu.");
    const optionKey = normalizedOptions(color, size, options);
    if (optionKey && others.some((v) => v.option_key === optionKey))
      throw new Error("Tổ hợp màu, cỡ và tùy chọn đã tồn tại.");
    const body = {
      sku,
      barcode,
      list_price: price,
      color,
      size,
      specs,
      option_values: options,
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
    const initial_stock = Number(formText(form, "initial"));
    if (
      !Number.isSafeInteger(initial_stock) ||
      initial_stock < 0 ||
      initial_stock > 2147483647
    )
      throw new Error("Tồn ban đầu phải là số nguyên không âm.");
    if (saved) throw new Error("SKU đã được tạo. Tải lại danh sách.");
    const created = await responseData(
      api.POST("/api/v1/admin/products/{id}/variants", {
        headers,
        params: { path: { id: product.id } },
        body: { ...body, initial_stock },
      }),
    );
    setSaved(true);
    return created;
  }
  return (
    <details className="catalog-sku">
      <summary>
        {variant ? (
          <>
            <strong>{variant.sku}</strong> · {variant.color || "Không màu"}/
            {variant.size || "Mặc định"} · {formatVnd(variant.list_price)}{" "}
            <StatusBadge value={variant.status} />
          </>
        ) : (
          "Thêm SKU"
        )}
      </summary>
      {variant && (
        <div className="catalog-between">
          <p>
            Tồn thực {variant.on_hand} · Đang giữ {variant.reserved} · Khả dụng{" "}
            {variant.available}
          </p>
          <Link
            className="admin-button"
            to={
              "/admin/inventory?" +
              new URLSearchParams({ variant: variant.id, sku: variant.sku })
            }
          >
            Điều chỉnh kho
          </Link>
        </div>
      )}
      {!variant && product.kind === "ACCESSORY" && (
        <p>
          Phụ kiện không phân loại: để trống màu, cỡ và tùy chọn để tạo SKU mặc
          định.
        </p>
      )}
      <SaveForm
        save={save}
        label={variant ? "Lưu SKU" : "Thêm SKU"}
        disabled={saved}
        onDirty={onDirty}
        confirm={(form) => {
          if (!variant) return undefined;
          const price = Number(formText(form, "price"));
          const status = formText(form, "status");
          const changePrice = price !== variant.list_price;
          const changeStatus = status !== variant.status;
          return changePrice || changeStatus
            ? "Thay đổi SKU " +
                variant.sku +
                " · " +
                (variant.color || "Không màu") +
                " · " +
                (variant.size || "Mặc định") +
                (changePrice
                  ? ": " +
                    formatVnd(variant.list_price) +
                    " → " +
                    formatVnd(price)
                  : "") +
                (changeStatus ? "; đổi trạng thái bán" : "") +
                "?"
            : undefined;
        }}
      >
        <Field label="Mã SKU">
          <input
            required
            maxLength={80}
            name="sku"
            defaultValue={variant?.sku ?? ""}
          />
        </Field>
        <Field label="Mã vạch">
          <input
            name="barcode"
            maxLength={32}
            defaultValue={variant?.barcode ?? ""}
          />
        </Field>
        <Field label="Màu">
          <input
            name="color"
            maxLength={100}
            defaultValue={variant?.color ?? ""}
          />
        </Field>
        <Field label="Cỡ">
          <input
            name="size"
            maxLength={100}
            defaultValue={variant?.size ?? ""}
          />
        </Field>
        <Field label="Giá niêm yết (VND)">
          <input
            name="price"
            type="number"
            min={1}
            max={Number.MAX_SAFE_INTEGER}
            step={1}
            required
            defaultValue={variant?.list_price}
          />
        </Field>
        <Field label="Trạng thái SKU">
          <select name="status" defaultValue={variant?.status ?? "ACTIVE"}>
            <option value="ACTIVE">Đang bán</option>
            <option value="HIDDEN">Đã ẩn</option>
            <option value="DISCONTINUED">Ngừng bán</option>
          </select>
        </Field>
        {!variant && (
          <Field label="Tồn ban đầu">
            <input
              name="initial"
              type="number"
              min={0}
              max={2147483647}
              step={1}
              required
              defaultValue={0}
            />
          </Field>
        )}
        <SpecFields
          value={options}
          change={(next) => {
            setOptions(next);
            onDirty(true);
          }}
          title="Tùy chọn SKU"
        />
        <SpecFields
          value={specs}
          change={(next) => {
            setSpecs(next);
            onDirty(true);
          }}
          title="Thông số riêng SKU"
        />
      </SaveForm>
    </details>
  );
}
