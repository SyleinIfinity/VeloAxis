import { Link } from "react-router";
export { ErrorState, Loading } from "@veloaxis/ui/States";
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
