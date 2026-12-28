export function ErrorState({
  retry,
  title = "Chưa tải được sản phẩm",
}: {
  retry: () => void;
  title?: string;
}) {
  return (
    <div className="state-panel" role="alert">
      <span className="state-symbol" aria-hidden="true">
        !
      </span>
      <h2>{title}</h2>
      <p>Vui lòng thử lại sau ít phút.</p>
      <button className="button primary" onClick={retry}>
        Thử lại
      </button>
    </div>
  );
}
export function Loading({ label = "Đang tải sản phẩm" }: { label?: string }) {
  return (
    <div className="skeleton-grid" role="status" aria-label={label}>
      {[1, 2, 3].map((i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}
