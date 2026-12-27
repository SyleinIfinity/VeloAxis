import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../../features/auth/AuthContext";
import {
  claimVoucher,
  fetchPromotions,
  type Promotion,
} from "../../features/vouchers/api";
import {
  VoucherCard,
  VoucherConditions,
} from "../../features/vouchers/VoucherCard";
import { ApiError } from "../../shared/api/client";
import { ErrorState, Loading } from "../../shared/ui/States";
import "../../features/vouchers/vouchers.css";

const filters = [
  "Tất cả",
  "Giảm theo %",
  "Giảm tiền mặt",
  "Đang mở nhận",
  "Sắp hết hạn",
];

export function PromotionsPage() {
  const { user, isLoading } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState(0);
  const [details, setDetails] = useState<Promotion | null>(null);
  const [notice, setNotice] = useState("");
  const [unavailable, setUnavailable] = useState<Record<string, string>>({});
  const query = useQuery({
    queryKey: ["promotions", user?.id ?? "guest"],
    queryFn: fetchPromotions,
    enabled: !isLoading,
    refetchInterval: 60_000,
  });
  const focus = params.get("focus");
  useEffect(() => {
    if (!query.data || !focus) return;
    document.getElementById(`voucher-${focus}`)?.focus({ preventScroll: true });
    document
      .getElementById(`voucher-${focus}`)
      ?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [query.data, focus]);
  const mutation = useMutation({
    mutationFn: claimVoucher,
    onSuccess: async () => {
      setNotice("Đã lưu voucher vào ví của bạn.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["promotions"] }),
        queryClient.invalidateQueries({ queryKey: ["vouchers"] }),
      ]);
    },
    onError: async (error, id) => {
      setNotice(error.message);
      if (error instanceof ApiError && error.status === 409) {
        setUnavailable((old) => ({
          ...old,
          [id]:
            error.code === "VOUCHER_OUT_OF_QUOTA"
              ? "Đã hết lượt"
              : error.code === "VOUCHER_EXPIRED"
                ? "Đã hết hạn"
                : "Tạm ngừng nhận",
        }));
        await queryClient.invalidateQueries({ queryKey: ["promotions"] });
      }
      if (error instanceof ApiError && error.status === 401)
        navigate(
          `/login?return_to=${encodeURIComponent(`/promotions?focus=${id}`)}`,
        );
    },
  });
  function collect(id: string) {
    setNotice("");
    if (!user) {
      navigate(
        `/login?return_to=${encodeURIComponent(`/promotions?focus=${id}`)}`,
      );
      return;
    }
    mutation.mutate(id);
  }
  const items = (query.data ?? []).filter((voucher) =>
    filter === 1
      ? voucher.rule.discount_type === "PERCENT"
      : filter === 2
        ? voucher.rule.discount_type === "FIXED"
        : filter === 3
          ? voucher.remaining_quota > 0
          : filter === 4
            ? new Date(voucher.ends_at).getTime() - Date.now() <= 7 * 86400000
            : true,
  );
  return (
    <div className="promotions-page">
      <div className="container">
        <nav className="voucher-breadcrumb" aria-label="Đường dẫn">
          <Link to="/">Trang chủ</Link>
          <span>/</span>
          <span>Khuyến mãi</span>
        </nav>
        <section className="promotions-hero">
          <div>
            <span className="eyebrow">THÊM ƯU ĐÃI · THÊM HÀNH TRÌNH</span>
            <h1>
              Ưu đãi cho
              <br />
              <em>chặng đường mới.</em>
            </h1>
            <p>
              Chọn voucher phù hợp, lưu vào ví và áp dụng khi thanh toán. Những
              chuyến đi đáng nhớ bắt đầu từ đây.
            </p>
            <Link className="button primary" to="/account/vouchers">
              Ví voucher của tôi <span aria-hidden="true">↗</span>
            </Link>
          </div>
          <div className="promotions-hero-art" aria-hidden="true">
            <div className="hero-ticket">
              <span>VELOAXIS / VOUCHER</span>
              <strong>ĐI XA HƠN</strong>
              <small>Ưu đãi đồng hành cùng bạn</small>
              <div className="ticket-dashes" />
              <span>NHẬN VÀO VÍ → DÙNG KHI THANH TOÁN</span>
            </div>
            <span className="hero-orbit">✦</span>
          </div>
        </section>
        <div className="voucher-section-heading">
          <div>
            <span className="eyebrow">DÀNH CHO BẠN</span>
            <h2>Khám phá voucher</h2>
          </div>
          <span>
            {query.data
              ? `${query.data.length} ưu đãi đang mở`
              : "Ưu đãi được cập nhật thường xuyên"}
          </span>
        </div>
        <div className="voucher-filters" aria-label="Lọc khuyến mãi">
          {filters.map((label, index) => (
            <button
              key={label}
              aria-pressed={filter === index}
              onClick={() => setFilter(index)}
            >
              {label}
            </button>
          ))}
        </div>
        <p className="voucher-notice" role="status" aria-live="polite">
          {notice}
        </p>
        {query.isPending || isLoading ? (
          <Loading label="Đang tải khuyến mãi" />
        ) : query.isError ? (
          <ErrorState
            title="Chưa tải được khuyến mãi"
            retry={() => void query.refetch()}
          />
        ) : items.length === 0 ? (
          <div className="voucher-empty">
            <span aria-hidden="true">✦</span>
            <h2>Chưa có voucher phù hợp</h2>
            <p>Ưu đãi mới sẽ xuất hiện tại đây. Hãy quay lại sau nhé.</p>
            <Link className="button primary" to="/products">
              Khám phá sản phẩm
            </Link>
          </div>
        ) : (
          <div className="voucher-grid">
            {items.map((voucher) => (
              <VoucherCard
                key={voucher.id}
                voucher={voucher}
                focused={focus === voucher.id}
                conditions={() => setDetails(voucher)}
              >
                {voucher.claimed_by_me ? (
                  <Link className="button voucher-saved" to="/account/vouchers">
                    ✓ Đã lưu · Xem ví
                  </Link>
                ) : user && user.role !== "CUSTOMER" ? (
                  <span>Dành cho khách hàng</span>
                ) : (
                  <button
                    className="button primary"
                    disabled={
                      mutation.isPending ||
                      voucher.remaining_quota === 0 ||
                      !!unavailable[voucher.id]
                    }
                    onClick={() => collect(voucher.id)}
                  >
                    {mutation.isPending && mutation.variables === voucher.id
                      ? "Đang thu thập…"
                      : unavailable[voucher.id] ||
                        (voucher.remaining_quota === 0
                          ? "Đã hết lượt"
                          : "Thu thập")}
                  </button>
                )}
              </VoucherCard>
            ))}
          </div>
        )}
        <aside className="voucher-how">
          <h2>Nhận ưu đãi, sẵn sàng lăn bánh</h2>
          <ol>
            <li>
              <strong>01 · Chọn voucher</strong>
              <span>Xem điều kiện và sản phẩm áp dụng.</span>
            </li>
            <li>
              <strong>02 · Lưu vào ví</strong>
              <span>Đăng nhập và thu thập trước khi hết lượt.</span>
            </li>
            <li>
              <strong>03 · Dùng khi thanh toán</strong>
              <span>Mỗi đơn áp dụng một voucher phù hợp.</span>
            </li>
          </ol>
        </aside>
        {details && (
          <VoucherConditions voucher={details} close={() => setDetails(null)} />
        )}
      </div>
    </div>
  );
}
