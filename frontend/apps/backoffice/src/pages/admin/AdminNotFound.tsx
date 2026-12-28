import { Link } from "react-router";
export function AdminNotFound() {
  return <div className="admin-empty"><h2>Không tìm thấy trang quản trị</h2><p>Đường dẫn không tồn tại hoặc đã được thay đổi.</p><Link className="admin-button primary" to="/admin">Về tổng quan</Link></div>;
}
