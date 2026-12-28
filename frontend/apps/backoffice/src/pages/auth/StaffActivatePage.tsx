import { useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { api, extractApiError } from "@veloaxis/api-client";

export function StaffActivatePage() {
  const [params, setParams] = useSearchParams();
  const [token] = useState(() => params.get("token") ?? "");
  useEffect(() => {
    document.title = "Kích hoạt tài khoản | VeloAxis";
    if (params.has("token")) setParams({}, { replace: true });
  }, [params, setParams]);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: apiErr, response } = await api.POST(
        "/api/v1/internal/auth/staff/activate",
        {
          body: {
            token,
            password,
            confirm_password: confirm,
          },
        },
      );
      if (!response.ok) {
        throw extractApiError(
          apiErr,
          response.status,
          "Không thể kích hoạt tài khoản nhân viên.",
        );
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đã có lỗi xảy ra.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-card">
      <h1>Kích hoạt tài khoản nhân viên</h1>
      {done ? (
        <div>
          <p style={{ color: "#059669", fontWeight: 600 }}>
            Tài khoản nhân viên đã kích hoạt thành công!
          </p>
          <Link to="/login" className="button primary">
            Đăng nhập cổng nội bộ
          </Link>
        </div>
      ) : !token ? (
        <p className="form-alert">
          Thiếu mã kích hoạt trong đường dẫn. Vui lòng mở lại liên kết từ email
          lời mời.
        </p>
      ) : (
        <form onSubmit={onSubmit} style={{ display: "grid", gap: "12px" }}>
          <label>
            Mật khẩu mới (tối thiểu 8 ký tự)
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label>
            Xác nhận mật khẩu
            <input
              type="password"
              required
              minLength={8}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          {error && (
            <p className="form-alert" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="button primary" disabled={busy}>
            {busy ? "Đang kích hoạt..." : "Xác nhận kích hoạt"}
          </button>
        </form>
      )}
    </div>
  );
}
