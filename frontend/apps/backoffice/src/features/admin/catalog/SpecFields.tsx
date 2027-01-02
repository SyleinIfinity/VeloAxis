import { useState } from "react";
import type { Json } from "./catalogPolicy";
import { normalizeObject, isRecord } from "./catalogPolicy";

const labels: Record<string, string> = {
  frame_material: "Khung",
  drivetrain: "Bộ truyền động",
  brake_type: "Phanh",
  wheel_diameter: "Bánh",
  material: "Chất liệu",
  dimensions: "Kích thước",
  mount_standard: "Chuẩn gắn",
  compatibility: "Tương thích",
  weight_kg: "Khối lượng (kg)",
  weight_g: "Khối lượng (g)",
  speeds: "Số tốc độ",
  fork_type: "Phuộc",
  tire_spec: "Lốp",
  bicycle_type: "Loại xe",
  accessory_type: "Loại phụ kiện",
};
const preset: Record<string, string[]> = {
  BIKE: [
    "frame_material",
    "drivetrain",
    "brake_type",
    "wheel_diameter",
    "speeds",
    "weight_kg",
  ],
  ACCESSORY: [
    "material",
    "dimensions",
    "mount_standard",
    "compatibility",
    "weight_g",
  ],
};
type Kind = "string" | "number" | "boolean" | "array" | "object" | "null";
const defaultValue: Record<Kind, Json> = {
  string: "",
  number: 0,
  boolean: false,
  array: [],
  object: {},
  null: null,
};
function kindOf(v: Json): Kind {
  return v === null ? "null" : Array.isArray(v) ? "array" : (typeof v as Kind);
}

function ValueField({
  value,
  change,
  label,
}: {
  value: Json;
  change: (value: Json) => void;
  label: string;
}) {
  const kind = kindOf(value);
  const [unit, setUnit] = useState("");
  return (
    <div className="catalog-spec-value">
      <label className="admin-field">
        <span>Kiểu giá trị</span>
        <select
          value={kind}
          onChange={(e) => change(defaultValue[e.target.value as Kind])}
        >
          <option value="string">Văn bản</option>
          <option value="number">Số</option>
          <option value="boolean">Đúng / sai</option>
          <option value="array">Danh sách</option>
          <option value="object">Nhóm trường</option>
          <option value="null">Chưa đặt</option>
        </select>
      </label>
      {typeof value === "string" ? (
        <>
          <label className="admin-field">
            <span>{label}</span>
            <input value={value} onChange={(e) => change(e.target.value)} />
          </label>
          <label className="admin-field">
            <span>Đơn vị (nếu có)</span>
            <input
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="cm, mm, kg…"
            />
          </label>
          <button
            type="button"
            className="admin-button"
            disabled={!unit.trim() || !value.trim()}
            onClick={() => {
              change(value.trim() + " " + unit.trim());
              setUnit("");
            }}
          >
            Gắn đơn vị vào giá trị
          </button>
        </>
      ) : typeof value === "number" ? (
        <label className="admin-field">
          <span>{label}</span>
          <input
            required
            type="number"
            step="any"
            value={Number.isFinite(value) ? value : ""}
            onChange={(e) =>
              change(e.target.value === "" ? NaN : Number(e.target.value))
            }
          />
        </label>
      ) : typeof value === "boolean" ? (
        <label className="admin-field">
          <span>{label}</span>
          <select
            value={String(value)}
            onChange={(e) => change(e.target.value === "true")}
          >
            <option value="true">Đúng</option>
            <option value="false">Sai</option>
          </select>
        </label>
      ) : Array.isArray(value) ? (
        <div className="catalog-nested">
          {value.map((item, i) => (
            <div key={i}>
              <ValueField
                value={item}
                label={label + " " + (i + 1)}
                change={(next) =>
                  change(value.map((v, j) => (i === j ? next : v)))
                }
              />
              <button
                type="button"
                className="admin-button"
                onClick={() => change(value.filter((_, j) => i !== j))}
              >
                Bỏ mục {i + 1}
              </button>
            </div>
          ))}
          <button
            type="button"
            className="admin-button"
            onClick={() => change([...value, ""])}
          >
            Thêm mục
          </button>
        </div>
      ) : value !== null && isRecord(value) ? (
        <SpecFields value={value} change={change} title="Trường con" />
      ) : null}
    </div>
  );
}
export function SpecFields({
  value,
  change,
  title,
  kind,
}: {
  value: unknown;
  change: (next: Record<string, Json>) => void;
  title: string;
  kind?: string;
}) {
  const record = normalizeObject(value);
  const [name, setName] = useState("");
  function add(key: string) {
    const trimmed = key.trim();
    if (trimmed && !Object.hasOwn(record, trimmed)) {
      change({
        ...record,
        [trimmed]:
          trimmed.endsWith("_kg") ||
          trimmed.endsWith("_g") ||
          trimmed === "speeds"
            ? 0
            : "",
      });
      setName("");
    }
  }
  return (
    <fieldset className="catalog-spec">
      <legend>{title}</legend>
      {Object.entries(record).map(([key, val]) => (
        <div className="catalog-spec-row" key={key}>
          <div className="catalog-between">
            <strong>{labels[key] ?? key}</strong>
            <button
              type="button"
              className="admin-button"
              onClick={() =>
                change(
                  Object.fromEntries(
                    Object.entries(record).filter(([k]) => k !== key),
                  ),
                )
              }
            >
              Bỏ trường
            </button>
          </div>
          <ValueField
            value={val}
            label={labels[key] ?? key}
            change={(next) => change({ ...record, [key]: next })}
          />
        </div>
      ))}
      {kind && (
        <div className="catalog-presets">
          {(preset[kind] ?? [])
            .filter((k) => !Object.hasOwn(record, k))
            .map((k) => (
              <button
                type="button"
                key={k}
                className="admin-button"
                onClick={() => add(k)}
              >
                + {labels[k]}
              </button>
            ))}
        </div>
      )}
      <div className="catalog-between">
        <label className="admin-field">
          <span>Tên trường tùy chỉnh</span>
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <button
          type="button"
          className="admin-button"
          disabled={!name.trim() || Object.hasOwn(record, name.trim())}
          onClick={() => add(name)}
        >
          Thêm trường
        </button>
      </div>
      {Object.hasOwn(record, name.trim()) && name.trim() && (
        <p role="alert">Tên trường đã tồn tại.</p>
      )}
    </fieldset>
  );
}
