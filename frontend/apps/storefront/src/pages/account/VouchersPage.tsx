import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../features/auth/AuthContext";
import {
  fetchWallet,
  type VoucherStatus,
  type WalletVoucher,
} from "../../features/vouchers/api";
import {
  VoucherCard,
  VoucherConditions,
} from "../../features/vouchers/VoucherCard";
import { ErrorState, Loading } from "../../shared/ui/States";
import "../../features/vouchers/vouchers.css";

const tabs: { status: VoucherStatus; label: string }[] = [
  { status: "AVAILABLE", label: "Dùng được" },
  { status: "HELD", label: "Đang giữ theo đơn" },
  { status: "USED", label: "Đã dùng" },
  { status: "EXPIRED", label: "Hết hạn" },
];
export function VouchersPage() {
  const { user } = useAuth();
  const [status, setStatus] = useState<VoucherStatus>("AVAILABLE");
  const [page, setPage] = useState(1);
  const [details, setDetails] = useState<WalletVoucher | null>(null);
  const isCustomer = user?.role === "CUSTOMER";
  const query = useQuery({
    queryKey: ["vouchers", user?.id, status, page],
    queryFn: () => fetchWallet(status, page),
    enabled: isCustomer,
    refetchInterval: 60_000,
  });
  const items = query.data?.items ?? [];
  if (!isCustomer) {
    return (
      <section className="voucher-wallet">
        <h1>Ví voucher</h1>
        <p role="status">Ví voucher dành riêng cho tài khoản khách hàng.</p>
        <Link className="button primary" to="/promotions">
          Xem khuyến mãi
        </Link>
      </section>
    );
  }
  return (
    <section className="voucher-wallet">
      <div className="voucher-section-heading">
        <div>
          <span className="eyebrow">ƯU ĐÃI CỦA BẠN</span>
          <h1>Ví voucher</h1>
        </div>
        <Link to="/promotions">Nhận thêm voucher →</Link>
      </div>
      <p>
        Quản lý voucher đã lưu và ưu đãi tặng riêng trong tài khoản của bạn.
      </p>
      <div className="voucher-filters" aria-label="Lọc trạng thái ví">
        {tabs.map((tab) => (
          <button
            key={tab.status}
            aria-pressed={status === tab.status}
            onClick={() => { setStatus(tab.status); setPage(1); }}
          >
            {tab.label} (
            {query.data?.counts[tab.status] ?? 0})
          </button>
        ))}
      </div>
      {query.isPending ? (
        <Loading label="Đang tải ví voucher" />
      ) : query.isError ? (
        <ErrorState
          title="Chưa tải được ví voucher"
          retry={() => void query.refetch()}
        />
      ) : !items.length ? (
        <div className="voucher-empty">
          <span aria-hidden="true">✦</span>
          <h2>Chưa có voucher ở mục này</h2>
          <p>
            Khám phá các ưu đãi đang mở và lưu voucher cho chuyến đi tiếp theo.
          </p>
          <Link className="button primary" to="/promotions">
            Khám phá khuyến mãi
          </Link>
        </div>
      ) : (
        <div className="voucher-grid">
          {items.map((voucher) => (
            <VoucherCard
              key={voucher.id}
              voucher={voucher}
              conditions={() => setDetails(voucher)}
            >
              {voucher.order_id ? (
                <Link
                  className="button primary"
                  to={`/account/orders/${voucher.order_id}`}
                >
                  {voucher.status === "HELD"
                    ? "Xem đơn đang giữ"
                    : "Xem đơn đã dùng"}
                </Link>
              ) : voucher.status === "AVAILABLE" ? (
                <Link
                  className="button primary"
                  to={`/products?release_id=${voucher.release_id}`}
                >
                  Dùng ngay
                </Link>
              ) : (
                <span className="voucher-badge">Đã hết hạn</span>
              )}
            </VoucherCard>
          ))}
        </div>
      )}
      {query.data && (page > 1 || query.data.total > 20) && (
        <nav aria-label="Phân trang ví voucher" className="voucher-filters">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>Trang trước</button>
          <span>Trang {page} / {Math.max(1, Math.ceil(query.data.total / 20))}</span>
          <button disabled={page * 20 >= query.data.total} onClick={() => setPage(page + 1)}>Trang sau</button>
        </nav>
      )}
      {details && (
        <VoucherConditions voucher={details} close={() => setDetails(null)} />
      )}
    </section>
  );
}
