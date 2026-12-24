import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router";
import { listAddresses } from "../../features/account/api";
import type { UserMe } from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import { removeOrdered, setCartOpen, useCartLines } from "../../features/cart/cart";
import "../../features/checkout/checkout.css";
import { DeliveryAddress } from "../../features/checkout/DeliveryAddress";
import {
  emptyForm,
  idempotencyKey,
  linkOrderKey,
  loadDraft,
  forgetOrderKey,
  saveDraft,
  parseSelection,
  validate,
  type CheckoutErrors,
  type CheckoutValues,
} from "../../features/checkout/checkoutForm";
import { CheckoutSummary } from "../../features/checkout/CheckoutSummary";
import { getOrderRepository, isLocalOrders } from "../../features/orders/api/repository";
import {
  OrderError,
  type CartLine,
  type Order,
  type PaymentMethod,
  type Quote,
} from "../../features/orders/model";
import { CardIcon, CashIcon } from "../../shared/ui/icons";
import { FormField } from "../../shared/ui/FormField";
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
      <button type="button" className="button subtle" onClick={() => setCartOpen(true)}>
        Mở giỏ hàng
      </button>
    </div>
  );
}

export function CheckoutPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const { user, isLoading } = useAuth();
  const cart = useCartLines();
  const buyNow = params.has("variant_id") || params.has("quantity");
  const single = buyNow ? parseSelection(params) : null;
  // Đơn đi theo giỏ cho tới khi được tạo; sau đó giữ nguyên danh sách đã đặt
  // (giỏ đã được dọn) cho tới lần mở checkout tiếp theo.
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

  if (!isLocalOrders)
    return <Notice title="Chưa thể đặt hàng" text="Dịch vụ đặt hàng chưa được kết nối." />;
  if (!selection.length)
    return <Notice title="Chưa chọn sản phẩm" text="Hãy thêm sản phẩm vào giỏ hoặc bấm Mua ngay." />;
  if (isLoading)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (!user) return <Navigate to="/login" state={{ from }} replace />;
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
  const repository = getOrderRepository({ id: profile.id, email: profile.email ?? "" }, scenario);
  const quoteQuery = useQuery({
    queryKey: ["orders", "quote", profile.id, selection, scenario],
    queryFn: () => repository.quote(selection),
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
  // Giỏ đổi ngay trên trang này: bỏ các thông báo của danh sách cũ.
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
    const code = quoteQuery.error instanceof OrderError ? quoteQuery.error.code : "";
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
  const method: PaymentMethod = values.payment_method === "cod" ? "cod" : "stripe";

  async function pay(id: string) {
    try {
      const session = await repository.startCheckout(id);
      const url = session.checkout_url;
      if (!url) throw new OrderError("REDIRECT_FAILED");
      if (url.startsWith("/")) navigate(url);
      else window.location.assign(url);
    } catch {
      setFailure("Đơn đã được tạo nhưng chưa mở được trang thanh toán.");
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
      (event.currentTarget.elements.namedItem(first) as HTMLInputElement).focus();
      return;
    }
    if (!address) return;
    const input = {
      items: selection.map((line, i) => ({
        ...line,
        expected_unit_price: quote.items[i].unit_price,
      })),
      payment_method: method,
      recipient: { full_name: values.full_name.trim(), phone: values.phone.trim() },
      shipping_address: {
        country: "VN" as const,
        province: address.province_name ?? address.province_code,
        ward: address.ward_name ?? address.ward_code,
        street_address: address.address_line,
      },
    };
    saveDraft(profile.id, selection, values);
    void guard(async () => {
      try {
        const key = idempotencyKey(profile.id, JSON.stringify(input));
        const order = await repository.createOrder(input, key);
        linkOrderKey(key, order.id);
        // Đơn cũ đã kết thúc không phải kết quả của lần mua này.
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
          // Chốt danh sách trước khi giỏ bị dọn để trang không đổi theo giỏ.
          flushSync(onPlaced);
          removeOrdered(selection);
        }
        // Đơn cũ đã chuyển trạng thái thì không mở phiên mới.
        if (order.checkout_eligible) await pay(order.id);
        else navigate(`/checkout/result/${order.id}`);
      } catch (error) {
        const code = error instanceof OrderError ? error.code : "";
        if (error instanceof OrderError && error.code === "PRICE_CHANGED" && error.quote) {
          setChanged({ before: quote, after: error.quote });
          setFailure("Giá đã thay đổi. Kiểm tra lại trước khi đặt.");
        } else if (blocked[code]) setSoldOut(blocked[code]!);
        else setFailure("Chưa tạo được đơn. Vui lòng thử lại.");
      }
    });
  }

  const field = (name: keyof CheckoutValues, label: string, autoComplete?: string) => (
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
            <form id="checkout-form" className="recipient-fields" noValidate onSubmit={submit}>
              {field("full_name", "Họ và tên", "name")}
              {field("phone", "Số điện thoại", "tel")}
            </form>
            {addressQuery.isPending ? (
              <Loading label="Đang tải địa chỉ" />
            ) : addressQuery.isError ? (
              <p className="form-alert" role="alert">
                Chưa tải được địa chỉ.{" "}
                <button type="button" className="link-button" onClick={() => void addressQuery.refetch()}>
                  Thử lại
                </button>
              </p>
            ) : (
              <DeliveryAddress
                ownerId={profile.id}
                addresses={addresses}
                selected={address}
                onSelect={(id) => setValues((current) => ({ ...current, address_id: id }))}
                locked={Boolean(orderId)}
              />
            )}
          </section>
          <section className="shop-card" aria-labelledby="payment-title">
            <h2 id="payment-title">Phương thức thanh toán</h2>
            <fieldset className="payment-options" disabled={Boolean(orderId)} aria-labelledby="payment-title">
              {(
                [
                  ["stripe", "Thẻ qua Stripe", "Thanh toán mô phỏng trên trang đơn hàng. Không thu tiền thật.", <CardIcon />],
                  ["cod", "Thanh toán khi nhận hàng (COD)", "Trả tiền mặt cho người giao hàng.", <CashIcon />],
                ] as const
              ).map(([value, label, hint, icon]) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="payment_method"
                    form="checkout-form"
                    checked={method === value}
                    onChange={() => setValues({ ...values, payment_method: value })}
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
              Bạn đã có đơn {earlier.number} với nội dung này. Muốn mua thêm,
              hãy đặt đơn mới.{" "}
              <Link to={`/checkout/result/${earlier.id}`}>Xem đơn đó</Link>
            </p>
          )}
          {!orderId && (
            <>
              <button
                form="checkout-form"
                className="button primary"
                disabled={busy || Boolean(soldOut) || !address}
              >
                {earlier
                  ? "Đặt đơn mới"
                  : changed
                    ? "Xác nhận giá mới và đặt hàng"
                    : "Xác nhận đặt hàng"}
              </button>
              {addressQuery.isSuccess && !address && (
                <p className="summary-hint">Cần địa chỉ nhận hàng để đặt đơn.</p>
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
                  Mở lại thanh toán
                </button>
              )}
              <Link className="button subtle" to={`/checkout/result/${orderId}`}>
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
