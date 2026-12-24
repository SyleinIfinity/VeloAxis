import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router";
import type { UserMe } from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import "../../features/checkout/checkout.css";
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
import { OrderSummary } from "../../features/checkout/OrderSummary";
import { getOrderRepository, isLocalOrders } from "../../features/orders/api/repository";
import {
  OrderError,
  type CartLine,
  type Order,
  type Quote,
} from "../../features/orders/model";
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
    </div>
  );
}

export function CheckoutPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const { user, isLoading } = useAuth();
  const selection = parseSelection(params);
  const from = `${location.pathname}${location.search}`;

  useEffect(() => {
    document.title = "Thanh toán | VeloAxis";
  }, []);

  if (!isLocalOrders)
    return <Notice title="Chưa thể đặt hàng" text="Dịch vụ đặt hàng chưa được kết nối." />;
  if (!selection)
    return <Notice title="Chưa chọn sản phẩm" text="Hãy chọn phiên bản và số lượng rồi bấm Mua ngay." />;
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
      key={from}
      profile={user}
      selection={selection}
      scenario={params.get("mock") ?? ""}
    />
  );
}

function CheckoutForm({
  profile,
  selection,
  scenario,
}: {
  profile: UserMe;
  selection: CartLine;
  scenario: string;
}) {
  const navigate = useNavigate();
  const repository = getOrderRepository({ id: profile.id, email: profile.email ?? "" }, scenario);
  const quoteQuery = useQuery({
    queryKey: ["orders", "quote", profile.id, selection, scenario],
    queryFn: () => repository.quote([selection]),
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const [values, setValues] = useState<CheckoutValues>({
    ...emptyForm,
    full_name: profile.full_name,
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
    const input = {
      items: [{ ...selection, expected_unit_price: quote.items[0].unit_price }],
      recipient: { full_name: values.full_name.trim(), phone: values.phone.trim() },
      shipping_address: {
        country: "VN" as const,
        province: values.province.trim(),
        ward: values.ward.trim(),
        street_address: values.street_address.trim(),
        note: values.note.trim() || undefined,
      },
    };
    saveDraft(profile.id, selection, values);
    void guard(async () => {
      try {
        const key = idempotencyKey(profile.id, JSON.stringify(input));
        const order = await repository.createOrder(input, key);
        linkOrderKey(key, order.id);
        // Đơn cũ đã kết thúc không phải kết quả của lần mua này.
        if (order.status !== "PENDING_PAYMENT") {
          forgetOrderKey(order.id);
          setEarlier(order);
          return;
        }
        setEarlier(undefined);
        setOrderId(order.id);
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
      required={name !== "note"}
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
      <h1>Thanh toán</h1>
      <div className="checkout-grid">
        <section className="profile-card" aria-labelledby="shipping-title">
          <h2 id="shipping-title">Thông tin nhận hàng</h2>
          <p>
            Email đã xác minh: <strong>{profile.email}</strong>
          </p>
          <form className="account-form" noValidate onSubmit={submit}>
            {field("full_name", "Họ và tên", "name")}
            {field("phone", "Số điện thoại", "tel")}
            {field("province", "Tỉnh/Thành phố", "address-level1")}
            {field("ward", "Phường/Xã", "address-level2")}
            {field("street_address", "Số nhà, đường", "street-address")}
            {field("note", "Ghi chú (tùy chọn)")}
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
              <button className="button primary" disabled={busy || Boolean(soldOut)}>
                {earlier
                  ? "Đặt đơn mới"
                  : changed
                    ? "Xác nhận giá mới và đặt hàng"
                    : "Đặt hàng và thanh toán"}
              </button>
            )}
          </form>
          {orderId && (
            <div className="checkout-actions">
              <button
                className="button primary"
                disabled={busy}
                onClick={() => void guard(() => pay(orderId))}
              >
                Mở lại thanh toán
              </button>
              <Link className="button subtle" to={`/checkout/result/${orderId}`}>
                Xem trạng thái đơn
              </Link>
            </div>
          )}
          {soldOut && <Link to="/products">Quay lại sản phẩm</Link>}
        </section>
        <OrderSummary quote={quote} previous={changed?.before} />
      </div>
    </div>
  );
}
