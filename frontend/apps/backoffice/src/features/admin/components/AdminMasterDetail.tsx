import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

type ListState = { q: string; status: string; page: number; scroll: number; selection?: string; kind?: string; category?: string; brand?: string; threshold?: number };
const initial: ListState = { q: "", status: "", page: 1, scroll: 0 };
const ListContext = createContext<{
  state: Record<string, ListState>;
  update: (key: string, patch: Partial<ListState>) => void;
} | null>(null);

// Only non-persistent navigation state, destroyed with the authenticated layout.
export function AdminListStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Record<string, ListState>>({});
  const update = useCallback((key: string, patch: Partial<ListState>) => {
    setState(previous => {
      const current = previous[key] ?? initial;
      // URL handoffs and scroll restoration can request the same state again.
      // Do not re-render the entire Admin layout for a no-op.
      if ((Object.keys(patch) as (keyof ListState)[]).every(field =>
        Object.is(current[field], patch[field])
      )) return previous;
      return { ...previous, [key]: { ...current, ...patch } };
    });
  }, []);
  return <ListContext.Provider value={{ state, update }}>{children}</ListContext.Provider>;
}

export function useAdminList(key: string) {
  const context = useContext(ListContext);
  if (!context) throw new Error("AdminListStateProvider is missing");
  const { state, update } = context;
  // Keep the per-list update stable even when other lists change.
  const updateList = useCallback((patch: Partial<ListState>) => update(key, patch), [key, update]);
  return { state: state[key] ?? initial, update: updateList };
}

export function useDebouncedSearch(value: string) {
  const [debounced, setDebounced] = useState(value.trim());
  useEffect(() => {
    const timeout = window.setTimeout(() => setDebounced(value.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [value]);
  return debounced;
}

export function Pagination({ page, pageSize, total, onPage, disabled = false }: {
  page: number; pageSize: number; total: number; onPage: (page: number) => void; disabled?: boolean;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return <div className="admin-live-pagination" aria-label="Phân trang">
    <button className="admin-button" type="button" disabled={disabled || page <= 1} onClick={() => onPage(page - 1)}>Trước</button>
    <span aria-live="polite">{page}/{pages} · {total} kết quả</span>
    <button className="admin-button" type="button" disabled={disabled || page >= pages} onClick={() => onPage(page + 1)}>Sau</button>
  </div>;
}

// Preserve scroll when opening linked records and returning to the list.
export function AdminMasterDetail({ list, detail, detailOpen, listLabel, detailLabel, scroll, onScroll, listReady }: {
  list: ReactNode; detail: ReactNode; detailOpen: boolean;
  listLabel: string; detailLabel: string; scroll: number; onScroll: (value: number) => void; listReady: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (listReady && listRef.current?.clientHeight) listRef.current.scrollTop = scroll;
  }, [detailOpen, listReady, scroll]);
  return <div className={`admin-live-master-detail${detailOpen ? " has-detail" : ""}`}>
    <aside className="admin-live-list admin-card" aria-label={listLabel}>
      <div className="admin-live-list-scroll" ref={listRef} onScroll={e => {
        if (e.currentTarget.clientHeight > 0) onScroll(e.currentTarget.scrollTop);
      }}>{list}</div>
    </aside>
    <section className="admin-live-detail" aria-label={detailLabel}>{detail}</section>
  </div>;
}
