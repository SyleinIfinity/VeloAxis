import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import { listAddresses } from "../../features/account/api";
import type { UserMe } from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import {
  removeOrdered,
  setCartOpen,
  useSelectedCartLines,
} from "../../features/cart/cart";
import "../../features/checkout/checkout.css";
import { DeliveryAddress } from "../../features/checkout/DeliveryAddress";
import {
  emptyForm,
  forgetOrderKey,
  idempotencyKey,
  linkOrderKey,
  loadDraft,
  parseSelection,
  saveDraft,
  validate,
  type CheckoutErrors,
  type CheckoutValues,
} from "../../features/checkout/checkoutForm";
import { CheckoutSummary } from "../../features/checkout/CheckoutSummary";
import { getOrderRepository } from "../../features/orders/api/repository";
import {
  OrderError,
  type CartLine,
  type Order,
  type PaymentMethod,
  type Quote,
} from "@veloaxis/domain/order-model";
import { api, extractApiError } from "@veloaxis/api-client";
import type { WalletVoucher } from "../../features/vouchers/api";
import { money } from "@veloaxis/domain/catalog";
import { CardIcon, CashIcon } from "../../shared/ui/icons";
import { FormField } from "@veloaxis/ui/FormField";
import { Loading } from "../../shared/ui/States";

const blocked: Partial<Record<string, string>> = {
  OUT_OF_STOCK: "Sản phẩm không đủ hàng cho số lượng này.",
  PRODUCT_UNAVAILABLE: "Sản phẩm đã ngừng bán.",
};

function Notice({ title, text }: { title: string; text: string }) {
  return (
    <div className="state-panel" role="alert">
      <h1>{title}</h1>
      <p>{text}</p>
      <Link className="button primary" to="/products">
        Quay lại sản phẩm
      </Link>
      <button
        type="button"
        className="button subtle"
        onClick={() => setCartOpen(true)}
      >
        Mở giỏ hàng
      </button>
    </div>
  );
}

export function CheckoutPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const { user, isLoading } = useAuth();
  const cart = useSelectedCartLines();
  const buyNow = params.has("variant_id") || params.has("quantity");
  const single = buyNow ? parseSelection(params) : null;
  const [placed, setPlaced] = useState<{ at: string; lines: CartLine[] }>();
  const reopened = placed !== undefined && placed.at !== location.key;
  const selection = buyNow
    ? single
      ? [single]
      : []
    : placed && !reopened
      ? placed.lines
      : cart;
  const from = `${location.pathname}${location.search}`;

  useEffect(() => {
    document.title = "Thanh toán | VeloAxis";
  }, []);

  if (!selection.length)
    return (
      <Notice
        title="Chưa chọn sản phẩm"
        text="Hãy chọn sản phẩm trong giỏ hàng hoặc bấm Mua ngay."
      />
    );
  if (isLoading)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (!user) return <Navigate to="/login" state={{ from }} replace />;
  if (user.role !== "CUSTOMER")
    return (
      <Notice
        title="Chỉ tài khoản khách hàng được đặt mua"
        text="Tài khoản làm việc (Staff/Admin) tách biệt với tài khoản mua hàng."
      />
    );
  if (!user.email_verified)
    return (
      <div className="state-panel">
        <h1>Cần xác minh email</h1>
        <p>Xác minh email trước khi đặt hàng.</p>
        <Link className="button primary" to="/account" state={{ from }}>
          Xác minh email
        </Link>
      </div>
    );
  return (
    <CheckoutForm
      key={reopened ? `${from}:${location.key}` : from}
      profile={user}
      selection={selection}
      fromCart={!buyNow}
      onPlaced={() => setPlaced({ at: location.key, lines: selection })}
      scenario={params.get("mock") ?? ""}
    />
  );
}

function CheckoutForm({
  profile,
  selection,
  fromCart,
  scenario,
  onPlaced,
}: {
  onPlaced: () => void;
  profile: UserMe;
  selection: CartLine[];
  fromCart: boolean;
  scenario: string;
}) {
  const navigate = useNavigate();
  const repository = getOrderRepository(
    { id: profile.id, email: profile.email ?? "" },
    scenario,
  );
  const [voucherId, setVoucherId] = useState<string>("");

  const walletQuery = useQuery({
    queryKey: ["me", "vouchers", profile.id, "AVAILABLE"],
    queryFn: async ({ signal }) => {
      const vouchers: WalletVoucher[] = [];
      let page = 1;
      while (true) {
        const { data, error, response } = await api.GET("/api/v1/me/vouchers", {
          params: { query: { status: "AVAILABLE", page, page_size: 100 } }, signal,
        });
        if (!response.ok || !data)
          throw extractApiError(error, response.status, "Chưa tải được ví voucher.");
        vouchers.push(...data.items);
        if (!data.items.length || page * data.page_size >= data.total) break;
        page += 1;
      }
      return vouchers;
    },
  });

  const quoteQuery = useQuery({
    queryKey: ["orders", "quote", profile.id, selection, voucherId, scenario],
    queryFn: () => repository.quote(selection, undefined, voucherId || null),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const addressQuery = useQuery({
    queryKey: ["addresses", profile.id],
    queryFn: ({ signal }) => listAddresses(signal),
  });

  const [values, setValues] = useState<CheckoutValues>({
    ...emptyForm,
    full_name: profile.full_name ?? "",
    phone: profile.phone,
    ...loadDraft(profile.id, selection),
  });
  const [earlier, setEarlier] = useState<Order>();
  const [errors, setErrors] = useState<CheckoutErrors>({});
  const [changed, setChanged] = useState<{ before: Quote; after: Quote }>();
  const [failure, setFailure] = useState("");
  const [soldOut, setSoldOut] = useState("");
  const [orderId, setOrderId] = useState("");
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  const lines = JSON.stringify(selection);
  const [seenLines, setSeenLines] = useState(lines);
  if (seenLines !== lines) {
    setSeenLines(lines);
    setChanged(undefined);
    setEarlier(undefined);
    setSoldOut("");
    setFailure("");
  }

  if (quoteQuery.isPending)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (quoteQuery.isError) {
    const code =
      quoteQuery.error instanceof OrderError ? quoteQuery.error.code : "";
    return blocked[code] ? (
      <Notice title="Không thể đặt hàng" text={blocked[code]!} />
    ) : (
      <Notice title="Chưa tải được đơn hàng" text="Vui lòng thử lại sau." />
    );
  }

  const quote = changed?.after ?? quoteQuery.data;
  const addresses = addressQuery.data ?? [];
  const address =
    addresses.find((item) => item.id === values.address_id) ??
    addresses.find((item) => item.is_default) ??
    addresses[0];
  const method: PaymentMethod =
    values.payment_method === "cod" ? "cod" : "stripe";
  const wallet = walletQuery.data ?? [];
  const voucherBlocked = Boolean(voucherId && !quote.voucher_applied);

  async function pay(id: string) {
    try {
      const session = await repository.startCheckout(id);
      const url = session.checkout_url;
      if (!url) throw new OrderError("REDIRECT_FAILED");
      if (url.startsWith("/")) navigate(url);
      else window.location.assign(url);
    } catch {
      setFailure(
        "Đơn đã được tạo nhưng chưa mở được trang Stripe Checkout. Bạn có thể mở lại từ chi tiết đơn hàng.",
      );
    }
  }

  async function guard(action: () => Promise<void>) {
    if (sending.current) return;
    sending.current = true;
    setBusy(true);
    setFailure("");
    try {
      await action();
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate(values);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      (
        event.currentTarget.elements.namedItem(first) as HTMLInputElement
      )?.focus();
      return;
    }
    if (!address) return;
    if (voucherBlocked) {
      setFailure(
        quote.voucher_reason ??
          "Voucher đã chọn chưa đủ điều kiện áp dụng. Vui lòng bỏ chọn hoặc đổi voucher khác.",
      );
      return;
    }
    const input = {
      items: selection.map((line, i) => ({
        ...line,
        expected_unit_price: quote.items[i].unit_price,
      })),
      payment_method: method,
      recipient: {
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        email: profile.email ?? undefined,
      },
      shipping_address: {
        country: "VN" as const,
        province_code: address.province_code,
        province: address.province_name ?? address.province_code,
        ward_code: address.ward_code,
        ward: address.ward_name ?? address.ward_code,
        street_address: address.address_line,
      },
      voucher_id: voucherId || null,
      expected_discount_amount: quote.discount_amount,
      expected_total: quote.total,
    };
    saveDraft(profile.id, selection, values);
    void guard(async () => {
      try {
        const key = idempotencyKey(profile.id, JSON.stringify(input));
        const order = await repository.createOrder(input, key);
        linkOrderKey(key, order.id);
        const fresh =
          order.status === "PENDING_PAYMENT" ||
          (method === "cod" && order.status === "CONFIRMED");
        if (!fresh) {
          forgetOrderKey(order.id);
          setEarlier(order);
          return;
        }
        setEarlier(undefined);
        setOrderId(order.id);
        if (fromCart) {
          flushSync(onPlaced);
          removeOrdered(selection);
        }
        if (order.checkout_eligible) await pay(order.id);
        else navigate(`/checkout/result/${order.id}`);
      } catch (error) {
        const code = error instanceof OrderError ? error.code : "";
        if (code === "PRICE_CHANGED") {
          if (error instanceof OrderError && error.quote) {
            setChanged({ before: quote, after: error.quote });
          } else {
            void quoteQuery.refetch();
          }
          setFailure("Giá đã thay đổi. Kiểm tra lại trước khi đặt.");
        } else if (code === "VOUCHER_UNAVAILABLE" || code === "VOUCHER_HELD") {
          setFailure(
            "Voucher đã chọn không còn hợp lệ hoặc đang được giữ ở đơn khác. Vui lòng đổi lựa chọn.",
          );
        } else if (blocked[code]) setSoldOut(blocked[code]!);
        else setFailure("Chưa tạo được đơn. Vui lòng thử lại.");
      }
    });
  }

  const field = (
    name: keyof CheckoutValues,
    label: string,
    autoComplete?: string,
  ) => (
    <FormField
      label={label}
      name={name}
      autoComplete={autoComplete}
      value={values[name]}
      form="checkout-form"
      required
      readOnly={Boolean(orderId)}
      error={errors[name]}
      onChange={(event) => {
        setValues({ ...values, [name]: event.target.value });
        setErrors({ ...errors, [name]: undefined });
      }}
    />
  );

  return (
    <div className="container checkout-page">
      <h1>Đặt hàng</h1>
      <div className="checkout-grid">
        <div className="checkout-column">
          <section className="shop-card" aria-labelledby="shipping-title">
            <h2 id="shipping-title">Thông tin nhận hàng</h2>
            <p className="recipient-email">{profile.email}</p>
            <form
              id="checkout-form"
              className="recipient-fields"
              noValidate
              onSubmit={submit}
            >
              {field("full_name", "Họ và tên người nhận", "name")}
              {field("phone", "Số điện thoại", "tel")}
            </form>
            {addressQuery.isPending ? (
              <Loading label="Đang tải địa chỉ" />
            ) : addressQuery.isError ? (
              <p className="form-alert" role="alert">
                Chưa tải được địa chỉ.{" "}
                <button
                  type="button"
                  className="link-button"
                  onClick={() => void addressQuery.refetch()}
                >
                  Thử lại
                </button>
              </p>
            ) : (
              <DeliveryAddress
                ownerId={profile.id}
                addresses={addresses}
                selected={address}
                onSelect={(id) => {
                  const chosen = addresses.find((a) => a.id === id);
                  setValues((current) => ({
                    ...current,
                    address_id: id,
                    full_name: chosen?.recipient_name || current.full_name,
                    phone: chosen?.recipient_phone || current.phone,
                  }));
                }}
                locked={Boolean(orderId)}
              />
            )}
          </section>

          <section className="shop-card" aria-labelledby="voucher-title">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "8px",
              }}
            >
              <h2 id="voucher-title" style={{ margin: 0 }}>
                Áp dụng Voucher (tối đa 1 mã/đơn)
              </h2>
              <Link to="/promotions" style={{ fontSize: "0.9rem" }}>
                Thu thập thêm voucher →
              </Link>
            </div>
            <select
              aria-label="Chọn voucher trong ví"
              disabled={Boolean(orderId)}
              value={voucherId}
              onChange={(e) => setVoucherId(e.target.value)}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid #d1d5db",
                background: "#fff",
              }}
            >
              <option value="">— Không dùng voucher —</option>
              {wallet.map((v) => (
                <option key={v.id} value={v.id}>
                  [{v.voucher_code}] {v.title} (
                  {v.rule.discount_type === "PERCENT"
                    ? `-${v.rule.discount_value}% tối đa ${money(v.rule.max_discount_amount ?? 0)}`
                    : `-${money(v.rule.discount_value)}`}
                  {" · "}Đơn từ {money(v.rule.min_spend_amount)})
                </option>
              ))}
            </select>
            {voucherId && quote.voucher_reason && (
              <p className="form-alert" role="alert" style={{ marginTop: "8px" }}>
                {quote.voucher_reason}
              </p>
            )}
            {voucherId && quote.voucher_applied && (
              <p style={{ color: "#059669", marginTop: "8px", fontSize: "0.9rem" }}>
                Đã áp dụng voucher! Tiết kiệm {money(quote.discount_amount ?? 0)}.
              </p>
            )}
          </section>

          <section className="shop-card" aria-labelledby="payment-title">
            <h2 id="payment-title">Phương thức thanh toán</h2>
            <fieldset
              className="payment-options"
              disabled={Boolean(orderId)}
              aria-labelledby="payment-title"
            >
              {(
                [
                  [
                    "stripe",
                    "Thẻ qua Stripe Sandbox (VND)",
                    "Kết nối trực tiếp Cloud Run Payment Function · Stripe Test Mode.",
                    <CardIcon />,
                  ],
                  [
                    "cod",
                    "Thanh toán khi nhận hàng (COD)",
                    "Trả tiền mặt cho người giao hàng.",
                    <CashIcon />,
                  ],
                ] as const
              ).map(([value, label, hint, icon]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="payment_method"
                    form="checkout-form"
                    checked={method === value}
                    onChange={() =>
                      setValues({ ...values, payment_method: value })
                    }
                  />
                  {icon}
                  <span>
                    <strong>{label}</strong>
                    <small>{hint}</small>
                  </span>
                </label>
              ))}
            </fieldset>
          </section>
        </div>
        <CheckoutSummary quote={quote} previous={changed?.before}>
          {(failure || soldOut) && (
            <p className="form-alert" role="alert">
              {soldOut || failure}
            </p>
          )}
          {earlier && (
            <p className="form-alert" role="alert">
              Bạn đã có đơn {earlier.number} với nội dung này.{" "}
              <Link to={`/checkout/result/${earlier.id}`}>Xem đơn đó</Link>
            </p>
          )}
          {!orderId && (
            <>
              <button
                form="checkout-form"
                className="button primary"
                disabled={
                  busy || Boolean(soldOut) || !address || voucherBlocked
                }
              >
                {busy
                  ? "Đang tạo đơn..."
                  : earlier
                    ? "Đặt đơn mới"
                    : changed
                      ? "Xác nhận giá mới và đặt hàng"
                      : "Xác nhận đặt hàng"}
              </button>
              {addressQuery.isSuccess && !address && (
                <p className="summary-hint">
                  Cần địa chỉ nhận hàng để đặt đơn.
                </p>
              )}
            </>
          )}
          {orderId && (
            <div className="checkout-actions">
              {method === "stripe" && (
                <button
                  type="button"
                  className="button primary"
                  disabled={busy}
                  onClick={() => void guard(() => pay(orderId))}
                >
                  Mở lại thanh toán Stripe
                </button>
              )}
              <Link
                className="button subtle"
                to={`/checkout/result/${orderId}`}
              >
                Xem trạng thái đơn
              </Link>
            </div>
          )}
          {soldOut && <Link to="/products">Quay lại sản phẩm</Link>}
        </CheckoutSummary>
      </div>
    </div>
  );
}
