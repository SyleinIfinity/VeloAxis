import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useAuth } from "../../features/auth/AuthContext";
import {
  claimVoucher,
  fetchPromotions,
  refreshWallet,
  type Promotion,
} from "../../features/vouchers/api";
import {
  VoucherCard,
  VoucherConditions,
} from "../../features/vouchers/VoucherCard";
import { ApiError } from "@veloaxis/api-client";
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
  useEffect(() => {
    document.title = "Khuyến mãi | VeloAxis";
  }, []);
  if (isLoading) return <Loading label="Đang kiểm tra phiên đăng nhập" />;
  return <Promotions key={user?.id ?? "guest"} />;
}

const week = 7 * 86_400_000;

function claimLimit(voucher: Promotion, now: number) {
  if (Date.parse(voucher.ends_at) <= now) return "Đã hết hạn";
  if (Date.parse(voucher.starts_at) > now) return "Chưa mở nhận";
  if (!voucher.remaining_quota) return "Đã hết lượt";
  return "";
}

function Promotions() {
  const { user, setUser } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState(0);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(Date.now);
  const queryKey = ["promotions", user?.id ?? "guest"];
  const query = useQuery({
    queryKey,
    queryFn: ({ signal }) => fetchPromotions(signal),
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 60_000,
  });
  // Re-evaluate at each boundary even when the API still returns the same list.
  useEffect(() => {
    const update = () => setNow(Date.now());
    const times =
      query.data?.flatMap((item) => {
        const end = Date.parse(item.ends_at);
        return [Date.parse(item.starts_at), end - week, end];
      }) ?? [];
    const next = Math.min(...times.filter((time) => time > now));
    const timer = window.setTimeout(
      update,
      Math.min(60_000, Math.max(0, next - Date.now())),
    );
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, [now, query.data]);
  const focus = params.get("focus");
  const lastFocus = useRef<string | null>(null);
  useEffect(() => {
    if (!query.data || !focus || focus === lastFocus.current) return;
    const card = document.getElementById(`voucher-${focus}`);
    if (!card) return;
    lastFocus.current = focus;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: "center" });
  }, [query.data, focus]);
  function login(id: string) {
    const path = "/promotions?focus=" + encodeURIComponent(id);
    navigate("/login?return_to=" + encodeURIComponent(path));
  }
  const mutation = useMutation({
    mutationFn: claimVoucher,
    retry: false,
    onSettled: async (saved, error) => {
      if (!user || (error instanceof ApiError && error.status === 401)) return;
      // A lost POST response is ambiguous. Re-read before allowing another attempt.
      await Promise.all([
        refreshWallet(queryClient, user.id),
        queryClient.invalidateQueries({ queryKey }),
      ]);
      if (saved) {
        queryClient.setQueryData<Promotion[]>(queryKey, (entries) =>
          entries?.map((item) =>
            item.id === saved.release_id
              ? { ...item, claimed_by_me: true }
              : item,
          ),
        );
      }
    },
  });
  function collect(id: string) {
    if (!user) return login(id);
    if (mutation.isPending) return;
    setNotice("Đang kiểm tra lượt nhận…");
    // Per-call handlers only run while this customer's component is mounted.
    mutation.mutate(id, {
      onSuccess: () => setNotice("Đã lưu voucher vào ví của bạn."),
      onError: (error) => {
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
          login(id);
        } else if (error instanceof ApiError && error.status === 409) {
          setNotice(
            error.code === "VOUCHER_OUT_OF_QUOTA"
              ? "Voucher đã hết lượt nhận."
              : error.code === "VOUCHER_EXPIRED"
                ? "Đợt khuyến mãi đã hết hạn."
                : error.message,
          );
        } else {
          const saved = queryClient
            .getQueryData<Promotion[]>(queryKey)
            ?.some((item) => item.id === id && item.claimed_by_me);
          setNotice(
            saved
              ? "Đã lưu voucher vào ví của bạn."
              : "Chưa xác nhận được kết quả. Hãy kiểm tra ví trước khi thử lại.",
          );
        }
      },
    });
  }
  const promotions = query.isSuccess ? query.data : [];
  const details = promotions.find((item) => item.id === detailId);
  const items = promotions.filter((voucher) =>
    filter === 1
      ? voucher.rule.discount_type === "PERCENT"
      : filter === 2
        ? voucher.rule.discount_type === "FIXED"
        : filter === 3
          ? !claimLimit(voucher, now)
          : filter === 4
            ? Date.parse(voucher.ends_at) > now &&
              Date.parse(voucher.ends_at) <= now + week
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
        {!promotions.length ? (
          <div className="voucher-section-heading">
            <h1>Khuyến mãi</h1>
            <Link to="/account/vouchers">Ví voucher của tôi</Link>
          </div>
        ) : (
          <>
            <section className="promotions-hero">
              <div>
                <span className="eyebrow">THÊM ƯU ĐÃI · THÊM HÀNH TRÌNH</span>
                <h1>
                  Ưu đãi cho
                  <br />
                  <em>chặng đường mới.</em>
                </h1>
                <p>
                  Chọn voucher phù hợp, lưu vào ví và áp dụng khi thanh toán.
                  Những chuyến đi đáng nhớ bắt đầu từ đây.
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
              <span>{promotions.length} ưu đãi</span>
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
          </>
        )}
        <p className="voucher-notice" role="status" aria-live="polite">
          {notice}
        </p>
        {query.isPending ? (
          <Loading label="Đang tải khuyến mãi" />
        ) : query.isError ? (
          <ErrorState
            title="Chưa tải được khuyến mãi"
            retry={() => void query.refetch()}
          />
        ) : !promotions.length ? (
          <div className="voucher-empty">
            <span aria-hidden="true">✦</span>
            <h2>Chưa có voucher phù hợp</h2>
            <p>Hiện cửa hàng chưa mở đợt nhận voucher nào.</p>
            <Link className="button primary" to="/products">
              Xem sản phẩm
            </Link>
          </div>
        ) : !items.length ? (
          <div className="voucher-empty">
            <h2>Không có ưu đãi khớp bộ lọc</h2>
            <button className="button primary" onClick={() => setFilter(0)}>
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="voucher-grid">
            {items.map((voucher) => (
              <VoucherCard
                key={voucher.id}
                voucher={voucher}
                focused={focus === voucher.id}
                conditions={() => setDetailId(voucher.id)}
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
                    disabled={mutation.isPending || !!claimLimit(voucher, now)}
                    onClick={() => collect(voucher.id)}
                  >
                    {mutation.isPending && mutation.variables === voucher.id
                      ? "Đang thu thập…"
                      : claimLimit(voucher, now) || "Thu thập"}
                  </button>
                )}
              </VoucherCard>
            ))}
          </div>
        )}
        {promotions.length > 0 && (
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
        )}
        {details && (
          <VoucherConditions
            voucher={details}
            close={() => setDetailId(null)}
          />
        )}
      </div>
    </div>
  );
}
