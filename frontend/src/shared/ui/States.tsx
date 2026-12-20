import { Link } from "react-router";
export function ErrorState({ retry }: { retry: () => void }) {
  return (
    <div className="state-panel" role="alert">
      <span className="state-symbol" aria-hidden="true">
        !
      </span>
      <h2>Chưa tải được sản phẩm</h2>
      <p>Vui lòng thử lại sau ít phút.</p>
      <button className="button primary" onClick={retry}>
        Thử lại
      </button>
    </div>
  );
}
export function NotFound() {
  return (
    <div className="state-panel">
      <span className="eyebrow">404</span>
      <h1>Không tìm thấy trang</h1>
      <p>Sản phẩm hoặc đường dẫn này không còn khả dụng.</p>
      <Link className="button primary" to="/products">
        Khám phá sản phẩm
      </Link>
    </div>
  );
}
export function Loading() {
  return (
    <div className="skeleton-grid" role="status" aria-label="Đang tải sản phẩm">
      {[1, 2, 3].map((i) => (
        <div key={i} className="skeleton" />
      ))}
    </div>
  );
}
