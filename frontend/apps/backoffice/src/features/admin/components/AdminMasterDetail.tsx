import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

type ListState = { q: string; status: string; page: number; scroll: number; selection?: string; kind?: string; category?: string; brand?: string; threshold?: number };
const initial: ListState = { q: "", status: "", page: 1, scroll: 0 };
const ListContext = createContext<{
  state: Record<string, ListState>;
  update: (key: string, patch: Partial<ListState>) => void;
} | null>(null);

// Only non-persistent navigation state, destroyed with the authenticated layout.
export function AdminListStateProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Record<string, ListState>>({});
  return <ListContext.Provider value={{
    state,
    update: (key, patch) => setState(previous => ({
      ...previous, [key]: { ...(previous[key] ?? initial), ...patch },
    })),
  }}>{children}</ListContext.Provider>;
}

export function useAdminList(key: string) {
  const context = useContext(ListContext);
  if (!context) throw new Error("AdminListStateProvider is missing");
  const state = context.state[key] ?? initial;
  return { state, update: (patch: Partial<ListState>) => context.update(key, patch) };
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
