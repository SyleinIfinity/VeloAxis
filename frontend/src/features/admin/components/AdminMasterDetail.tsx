import type { ReactNode } from "react";

export function AdminMasterDetail({ list, detail, detailOpen, listLabel, detailLabel }: {
  list: ReactNode;
  detail: ReactNode;
  detailOpen: boolean;
  listLabel: string;
  detailLabel: string;
}) {
  return (
    <div className={`admin-master-detail${detailOpen ? " is-detail-open" : ""}`}>
      <aside className="admin-master-list" aria-label={listLabel}>{list}</aside>
      <section className="admin-master-panel" aria-label={detailLabel}>{detail}</section>
    </div>
  );
}
