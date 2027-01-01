import { useQuery } from "@tanstack/react-query";
import { ApiError } from "@veloaxis/api-client";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useAuth } from "../../features/auth/AuthContext";
import {
  fetchWallet,
  walletKeys,
  type VoucherStatus,
  type WalletVoucher,
} from "../../features/vouchers/api";
import {
  VoucherCard,
  VoucherConditions,
} from "../../features/vouchers/VoucherCard";
import { ErrorState, Loading } from "../../shared/ui/States";
import { orderPath } from "../../shared/utils/orderPath";
import "../../features/vouchers/vouchers.css";

const tabs: { status: VoucherStatus; label: string }[] = [
  { status: "AVAILABLE", label: "Dùng được" },
  { status: "HELD", label: "Đang giữ theo đơn" },
  { status: "USED", label: "Đã dùng" },
  { status: "EXPIRED", label: "Hết hạn" },
];

function VoucherAction({ voucher }: { voucher: WalletVoucher }) {
  if (voucher.status === "AVAILABLE") {
    return (
      <Link
        className="button primary"
        to={`/products?release_id=${encodeURIComponent(voucher.release_id)}`}
      >
        Dùng ngay
      </Link>
    );
  }
  if (voucher.status === "EXPIRED")
    return <span className="voucher-badge">Đã hết hạn</span>;

  const path = orderPath(voucher.order_id);
  const held = voucher.status === "HELD";
  return path ? (
    <Link className="button primary" to={path}>
      {held ? "Xem đơn đang giữ" : "Xem đơn đã dùng"}
    </Link>
  ) : (
    <span className="voucher-badge">
      {held ? "Đang giữ theo đơn" : "Đã dùng"}
    </span>
  );
}

export function VouchersPage() {
  const { user, isLoading } = useAuth();
  useEffect(() => {
    document.title = "Ví voucher | VeloAxis";
  }, []);
  if (isLoading) return <Loading label="Đang kiểm tra phiên đăng nhập" />;
  if (user?.role !== "CUSTOMER") {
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
  return <CustomerWallet key={user.id} customerId={user.id} />;
}

function CustomerWallet({ customerId }: { customerId: string }) {
  const { setUser } = useAuth();
  const [status, setStatus] = useState<VoucherStatus>("AVAILABLE");
  const [page, setPage] = useState(1);
  const [detailId, setDetailId] = useState<WalletVoucher["id"] | null>(null);
  const query = useQuery({
    queryKey: walletKeys.page(customerId, status, page),
    queryFn: ({ signal }) => fetchWallet(status, page, 20, signal),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 60_000,
  });
  const data = query.isSuccess ? query.data : undefined;
  const items = data?.items ?? [];
  const details = items.find((item) => item.id === detailId);
  const lastPage = data
    ? Math.max(1, Math.ceil(data.total / data.page_size))
    : page;
  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 401)
      setUser(null);
  }, [query.error, setUser]);
  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [page, lastPage]);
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
            onClick={() => {
              setStatus(tab.status);
              setPage(1);
            }}
          >
            {tab.label} ({data?.counts[tab.status] ?? "…"})
          </button>
        ))}
      </div>
      {query.isPaused ? (
        <div className="state-panel" role="alert">
          <h2>Đã mất kết nối mạng</h2>
          <p>Kết nối lại để tiếp tục tải ví voucher.</p>
          <button
            className="button primary"
            onClick={() => void query.refetch()}
          >
            Thử lại
          </button>
        </div>
      ) : query.isPending || page > lastPage ? (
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
              conditions={() => setDetailId(voucher.id)}
            >
              <VoucherAction voucher={voucher} />
            </VoucherCard>
          ))}
        </div>
      )}
      {data && lastPage > 1 && page <= lastPage && (
        <nav aria-label="Phân trang ví voucher" className="voucher-filters">
          <button disabled={page === 1} onClick={() => setPage(page - 1)}>
            Trang trước
          </button>
          <span>
            Trang {page} / {lastPage}
          </span>
          <button
            disabled={page === lastPage}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </button>
        </nav>
      )}
      {details && (
        <VoucherConditions voucher={details} close={() => setDetailId(null)} />
      )}
    </section>
  );
}
