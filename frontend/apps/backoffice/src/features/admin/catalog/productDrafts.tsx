import {
  createContext,
  Fragment,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Product } from "./ProductEditor";

type Snapshot = Record<string, unknown>;
type WorkspaceProps = {
  productId?: string;
  ready: boolean;
  reload: () => Promise<void>;
  onDirty: (section: string, dirty: boolean) => void;
  onBusy: (busy: boolean) => void;
};
type Workspace = WorkspaceProps & {
  saving: boolean;
  begin: () => boolean;
  end: () => void;
};
const WorkspaceContext = createContext<Workspace | null>(null);

export function ProductDraftWorkspace({
  children,
  ...props
}: WorkspaceProps & { children: ReactNode }) {
  const lock = useRef(false);
  const [saving, setSaving] = useState(false);
  return (
    <WorkspaceContext.Provider
      value={{
        ...props,
        saving,
        begin: () => {
          if (lock.current || !props.ready) return false;
          lock.current = true;
          setSaving(true);
          props.onBusy(true);
          return true;
        },
        end: () => {
          lock.current = false;
          setSaving(false);
          props.onBusy(false);
        },
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useProductWorkspace() {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error("ProductDraftWorkspace is missing");
  return value;
}

// Compare only fields owned by the form, not versions, transient URLs,
// inventory counts or unrelated sections. Object key order is not a change.
function signature(value: unknown): string {
  if (value && typeof value === "object" && !Array.isArray(value)) {
    const fields = value as Snapshot;
    return (
      "{" +
      Object.keys(fields)
        .sort()
        .map((key) => JSON.stringify(key) + ":" + signature(fields[key]))
        .join(",") +
      "}"
    );
  }
  if (Array.isArray(value)) return "[" + value.map(signature).join(",") + "]";
  return JSON.stringify(value) ?? "null";
}

export function informationSnapshot(product?: Product): Snapshot {
  return {
    "Tên sản phẩm": product?.name ?? "",
    "Đường dẫn (slug)": product?.slug ?? "",
    "Danh mục (ID)": product?.category ?? null,
    "Thương hiệu (ID)": product?.brand ?? null,
    "Dòng sản phẩm": product?.model_name ?? null,
    Năm: product?.model_year ?? null,
    "Bảo hành (tháng)": product?.warranty_months ?? null,
    "Mô tả ngắn": product?.short_description ?? "",
    "Mô tả": product?.description ?? "",
    "Thông số kỹ thuật": product?.specs ?? {},
  };
}
export function gallerySnapshot(product: Product): Snapshot {
  return Object.fromEntries(
    [...product.images]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i, n) => [
        "Ảnh " + (n + 1),
        {
          "Mã ảnh": i.asset_id,
          "SKU (ID)": i.variant_id ?? null,
          "Ảnh chính": i.is_primary,
          "Thứ tự": i.sort_order,
          "Mô tả ảnh": i.alt_text ?? "",
        },
      ]),
  );
}
export function variantSnapshot(
  variant: Product["variants"][number],
): Snapshot {
  return {
    "Mã SKU": variant.sku,
    "Mã vạch": variant.barcode ?? null,
    Màu: variant.color ?? "",
    Cỡ: variant.size ?? "",
    "Giá niêm yết (VND)": variant.list_price,
    "Trạng thái SKU": variant.status,
    "Tùy chọn SKU": variant.option_values ?? {},
    "Thông số riêng SKU": variant.specs ?? {},
  };
}

type Draft = {
  dirty: boolean;
  change: (dirty: boolean) => void;
  saved: () => void;
  requireReview: () => void;
  reviewed: () => void;
  canSave: boolean;
  begin: () => boolean;
  end: () => void;
  reload: () => Promise<void>;
  productId?: string;
};
const DraftContext = createContext<Draft | null>(null);
export const useProductDraft = () => useContext(DraftContext);

function display(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Có" : "Không";
  if (Array.isArray(value)) return value.map(display).join(", ") || "—";
  if (typeof value === "object")
    return (
      Object.entries(value)
        .map(([key, child]) => key + ": " + display(child))
        .join("\n") || "—"
    );
  return String(value);
}

export function ProductDraftSection({
  section,
  label,
  snapshot,
  initialDirty = false,
  resetOnSave = true,
  children,
}: {
  section: string;
  label: string;
  snapshot: Snapshot;
  initialDirty?: boolean;
  resetOnSave?: boolean;
  children: (change: (dirty: boolean) => void) => ReactNode;
}) {
  const workspace = useProductWorkspace();
  const current = signature(snapshot);
  const [state, setState] = useState(() => ({
    baseline: snapshot,
    signature: current,
    dirty: initialDirty,
    revision: 0,
    review: false,
    read: false,
    saved: false,
  }));
  const [reading, setReading] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // A clean section follows authoritative data, including uncontrolled inputs.
  // A dirty section keeps its mounted input state until save/discard.
  if (!state.dirty && !state.review && state.signature !== current) {
    setState({
      ...state,
      baseline: snapshot,
      signature: current,
      revision: state.revision + 1,
    });
  }
  const conflict = state.dirty && state.signature !== current;
  const needsReview = conflict || state.review;
  const currentVerified = workspace.ready && (!state.review || state.read);
  const canResolve = currentVerified && !workspace.saving && !reading;
  const canSave =
    workspace.ready && !workspace.saving && !needsReview && !reading;
  function change(dirty: boolean) {
    if (!mounted.current) return;
    workspace.onDirty(section, dirty);
    setState((old) => ({ ...old, dirty, saved: false }));
  }
  function reset(saved: boolean) {
    if (!mounted.current) return;
    workspace.onDirty(section, false);
    setState((old) => ({
      ...old,
      dirty: false,
      review: false,
      read: false,
      saved,
      revision: old.revision + (saved && !resetOnSave ? 0 : 1),
    }));
  }
  function requireReview() {
    if (!mounted.current) return;
    workspace.onDirty(section, true);
    setState((old) => ({
      ...old,
      dirty: true,
      review: true,
      read: false,
      saved: false,
    }));
  }
  const reviewed = () => setState((old) => ({ ...old, read: true }));
  async function reload() {
    setReading(true);
    try {
      await workspace.reload();
      reviewed();
    } catch {
      setState((old) => ({ ...old, read: false }));
    } finally {
      setReading(false);
    }
  }
  const changes = [
    ...new Set([...Object.keys(state.baseline), ...Object.keys(snapshot)]),
  ].filter(
    (key) => signature(state.baseline[key]) !== signature(snapshot[key]),
  );
  return (
    <DraftContext.Provider
      value={{
        dirty: state.dirty,
        change,
        saved: () => reset(true),
        requireReview,
        reviewed,
        canSave,
        begin: () => canSave && workspace.begin(),
        end: workspace.end,
        reload: workspace.reload,
        productId: workspace.productId,
      }}
    >
      {needsReview && (
        <div className="catalog-note catalog-draft-review" role="alert">
          <strong>{label}: cần đối chiếu dữ liệu máy chủ</strong>
          <p>
            Bản nháp vẫn còn bên dưới. Không tự ghi đè hoặc gửi lại. Kiểm tra
            giá trị mới trước khi lưu.
          </p>
          {!currentVerified ? (
            <p>
              Chưa xác nhận dữ liệu mới. Đọc lại dữ liệu trước khi đối chiếu.
            </p>
          ) : changes.length > 0 ? (
            <dl className="catalog-draft-comparison">
              {changes.map((key) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>
                    <span>Trước khi sửa: </span>
                    {display(state.baseline[key])}
                  </dd>
                  <dd>
                    <span>Máy chủ hiện tại: </span>
                    {display(snapshot[key])}
                  </dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>Các trường của phần này chưa thay đổi trên máy chủ.</p>
          )}
          <div className="admin-live-actions">
            <button
              type="button"
              className="admin-button"
              disabled={workspace.saving || reading}
              onClick={() => void reload()}
            >
              {reading ? "Đang đọc…" : "Đọc lại dữ liệu"}
            </button>
            <button
              type="button"
              className="admin-button"
              disabled={!canResolve}
              onClick={() => {
                if (
                  window.confirm(
                    "Bỏ bản nháp phần này và dùng dữ liệu máy chủ?",
                  )
                )
                  reset(false);
              }}
            >
              Bỏ bản nháp phần này
            </button>
            <button
              type="button"
              className="admin-button"
              disabled={!canResolve}
              onClick={() => {
                if (
                  !window.confirm(
                    "Giữ bản nháp phần này? Lần lưu tiếp có thể ghi đè giá trị máy chủ vừa đối chiếu.",
                  )
                )
                  return;
                setState((old) => ({
                  ...old,
                  baseline: snapshot,
                  signature: current,
                  review: false,
                  read: false,
                }));
              }}
            >
              Giữ bản nháp sau đối chiếu
            </button>
          </div>
        </div>
      )}
      {state.dirty && !needsReview && (
        <p className="catalog-draft-indicator">
          {label}: Có thay đổi chưa lưu.
        </p>
      )}
      {state.saved && (
        <p className="catalog-draft-saved" role="status">
          {label}: Đã lưu.
        </p>
      )}
      <Fragment key={state.revision}>{children(change)}</Fragment>
    </DraftContext.Provider>
  );
}
