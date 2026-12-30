import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { flushSync } from "react-dom";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import { listAddresses, type Address } from "../../features/account/api";
import { fetchMe, type UserMe } from "../../features/auth/api";
import { useAuth } from "../../features/auth/AuthContext";
import {
  reloadCart,
  removeOrdered,
  setCartOpen,
  useSelectedCartLines,
  useServerCart,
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
import { PaymentClosedError } from "../../features/orders/api/accountApi";
import { resumePayment, useScreenSignal } from "../../features/orders/api/queries";
import { getOrderRepository, isLocalOrders } from "../../features/orders/api/repository";
import {
  OrderError,
  type CartLine,
  type Destination,
  type Order,
  type PaymentMethod,
  type Quote,
} from "@veloaxis/domain/order-model";
import {
  fetchAvailableVouchers,
  refreshWallet,
  walletKeys,
} from "../../features/vouchers/api";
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

// Những trường quyết định đơn giao cho ai, ở đâu.
const sameRecord = (a: Address, b: Address) =>
  (["recipient_name", "recipient_phone", "address_line", "province_code", "ward_code"] as const)
    .every((key) => (a[key] ?? "") === (b[key] ?? ""));

export function CheckoutPage() {
  const [params] = useSearchParams();
  const location = useLocation();
  const { user, isLoading } = useAuth();
  const cart = useSelectedCartLines();
  const server = useServerCart();
  const buyNow = params.has("variant_id") || params.has("quantity");
  const single = buyNow ? parseSelection(params) : null;
  const [done, setPlaced] = useState<{ owner?: string; at: string; lines: CartLine[] }>();
  // Đơn vừa đặt chỉ thuộc về đúng tài khoản đã đặt.
  const placed = done && done.owner === user?.id ? done : undefined;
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

  // Chưa biết giỏ của ai thì chờ, tránh báo giỏ trống hay dùng giỏ của người trước.
  const waiting =
    !buyNow &&
    !placed &&
    (server === "pending" ||
      (server !== null && (server.status === "loading" || (server.busy && !cart.length))) ||
      (server === null && user?.role === "CUSTOMER" && !isLocalOrders));
  if (waiting)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (!buyNow && !placed && server !== null && server !== "pending" && server.status === "error")
    return (
      <div className="state-panel" role="alert">
        <h1>Chưa tải được giỏ hàng</h1>
        <button type="button" className="button primary" onClick={() => void reloadCart()}>
          Thử lại
        </button>
      </div>
    );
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
      key={`${user.id}:${reopened ? `${from}:${location.key}` : from}`}
      profile={user}
      selection={selection}
      fromCart={!buyNow}
      onPlaced={() => setPlaced({ owner: user.id, at: location.key, lines: selection })}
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
  const { setUser } = useAuth();
  const screenSignal = useScreenSignal();
  // Rời trang hay đổi tài khoản thì phản hồi đến muộn không được điều hướng nữa.
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Phiên trong bộ nhớ có thể đã cũ: hỏi lại máy chủ xem ai đang đăng nhập.
  async function confirmOwner() {
    const me = await fetchMe();
    if (!alive.current) return null;
    if (me?.id === profile.id) return me;
    setUser(me);
    return null;
  }
  useEffect(() => {
    const recheck = () => {
      // Lỗi ở đây bỏ qua: lúc bấm đặt còn kiểm tra lại.
      if (document.visibilityState === "visible") void confirmOwner().catch(() => {});
    };
    window.addEventListener("visibilitychange", recheck);
    return () => window.removeEventListener("visibilitychange", recheck);
  }, [profile.id]);
  const repository = getOrderRepository(
    { id: profile.id, email: profile.email ?? "" },
    scenario,
  );
  const server = useServerCart();
  const synced = fromCart && server !== null && server !== "pending" ? server : null;
  const cartVersion = synced?.version;
  const [cartNotice, setCartNotice] = useState("");

  const walletQuery = useQuery({
    queryKey: walletKeys.checkout(profile.id),
    queryFn: ({ signal }) => fetchAvailableVouchers(signal),
    refetchOnMount: "always",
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
  // Bản chụp của địa chỉ đã chọn: tải lại sổ địa chỉ không được âm thầm đổi người nhận.
  const [picked, setPicked] = useState<Address>();
  const [edited, setEdited] = useState({ full_name: false, phone: false });
  const [held, setHeld] = useState<Quote>();
  const [earlier, setEarlier] = useState<Order>();
  const [errors, setErrors] = useState<CheckoutErrors>({});
  // Đổi giá: nhớ báo giá khách đã xem và mốc thời gian mà mọi báo giá cũ hơn đều bỏ.
  const [changed, setChanged] = useState<{ before: Quote; staleAt: number }>();
  const [failure, setFailure] = useState("");
  // Máy chủ đã bác mã này: báo giá có mã đó hết hiệu lực cho đến khi khách đổi hoặc bỏ.
  const [refusedVoucher, setRefusedVoucher] = useState("");
  const [soldOut, setSoldOut] = useState("");
  const [orderId, setOrderId] = useState("");
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  // Đang gửi hoặc đã có đơn thì nội dung khách xác nhận không đổi được nữa.
  const locked = busy || Boolean(orderId);
  const voucherId = values.voucher_id;
  const chooseVoucher = (voucher_id: string) => {
    const next = { ...values, voucher_id };
    setRefusedVoucher("");
    setFailure("");
    setValues(next);
    saveDraft(profile.id, selection, next);
  };

  const lines = JSON.stringify(selection);
  const [seenLines, setSeenLines] = useState(lines);
  if (seenLines !== lines) {
    setSeenLines(lines);
    setChanged(undefined);
    setEarlier(undefined);
    setSoldOut("");
    setFailure("");
  }

  const addresses = addressQuery.data ?? [];
  const nameOf = (a: Address) => a.recipient_name || profile.full_name || "";
  const phoneOf = (a: Address) => a.recipient_phone || profile.phone || "";
  const snapshotOf = (a: Address) =>
    JSON.stringify([nameOf(a), phoneOf(a), a.address_line, a.province_code, a.ward_code]);

  if (!picked && addressQuery.data) {
    const restored = values.address_id;
    const first = restored
      ? addresses.find((a) => a.id === restored)
      : (addresses.find((a) => a.is_default) ?? addresses[0]);
    // Nháp ghi một nội dung khác (hoặc không ghi): không tự ghép, khách chọn lại.
    if (first && (!restored || values.record === snapshotOf(first))) {
      setPicked(first);
      if (!restored)
        setValues((current) => ({
          ...current,
          address_id: first.id,
          record: snapshotOf(first),
          full_name: edited.full_name ? current.full_name : nameOf(first),
          phone: edited.phone ? current.phone : phoneOf(first),
        }));
    }
  }

  const record = addresses.find((a) => a.id === values.address_id);
  const missing = Boolean(
    values.address_id && addressQuery.isSuccess && !record,
  );
  const outdated = Boolean(picked && record && !sameRecord(picked, record));
  const unconfirmed = Boolean(!picked && record && values.record !== snapshotOf(record));
  const shipping = picked && {
    country: "VN" as const,
    province_code: picked.province_code,
    province: picked.province_name ?? picked.province_code,
    ward_code: picked.ward_code,
    ward: picked.ward_name ?? picked.ward_code,
    street_address: picked.address_line,
  };
  // Chỉ gửi address_id khi bản ghi còn nguyên, người nhận chưa bị sửa và hợp lệ:
  // máy chủ kiểm người nhận của bản ghi ngay ở bước báo giá.
  const recipientErrors = validate(values);
  const intact = Boolean(
    picked &&
      record &&
      !recipientErrors.full_name &&
      !recipientErrors.phone &&
      record.address_line === picked.address_line &&
      record.ward_code === picked.ward_code &&
      record.province_code === picked.province_code &&
      values.full_name.trim() === nameOf(record).trim() &&
      values.phone.trim() === phoneOf(record).trim(),
  );
  const destination: Destination | undefined = intact
    ? { address_id: values.address_id }
    : shipping && { shipping_address: shipping };

  // Máy chủ bác địa chỉ (ví dụ đơn vị hành chính cũ): vẫn báo giá không kèm địa chỉ
  // để khách giữ được biểu mẫu và đổi địa chỉ, nhưng không cho đặt.
  const [rejectedAddress, setRejectedAddress] = useState("");
  // Nhớ cả nội dung bản ghi bị bác: sửa đúng dưới cùng address_id thì được thử lại.
  const destinationId = JSON.stringify(destination ? [destination, picked] : null);
  const addressRejected = Boolean(destination) && rejectedAddress === destinationId;
  const quoted = addressRejected ? undefined : destination;

  const queryClient = useQueryClient();
  const quoteKey = [
    "orders",
    "quote",
    profile.id,
    selection,
    voucherId,
    quoted,
    // Cùng address_id nhưng nội dung khác thì phải báo giá lại.
    quoted && picked,
    cartVersion,
    scenario,
  ];
  const quoteQuery = useQuery({
    queryKey: quoteKey,
    queryFn: () =>
      repository.quote(selection, quoted, voucherId || null, cartVersion),
    enabled: !addressQuery.isPending,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (quoteQuery.data && quoteQuery.data !== held) setHeld(quoteQuery.data);
  if (
    destination &&
    !addressRejected &&
    quoteQuery.error instanceof OrderError &&
    quoteQuery.error.code === "ADDRESS_INVALID"
  )
    setRejectedAddress(destinationId);
  useEffect(() => {
    // Máy chủ bác địa chỉ: có thể bản ghi đã đổi hoặc bị xóa.
    if (addressRejected) void addressQuery.refetch();
  }, [addressRejected]);
  const cartConflict =
    quoteQuery.error instanceof OrderError && quoteQuery.error.code === "CART_CHANGED";
  const ownerConflict =
    quoteQuery.error instanceof OrderError && quoteQuery.error.code === "CUSTOMER_CHANGED";
  useEffect(() => {
    if (ownerConflict) void confirmOwner().catch(() => {});
  }, [ownerConflict]);
  useEffect(() => {
    if (!cartConflict) return;
    setCartNotice("Giỏ hàng đã thay đổi. Kiểm tra lại trước khi đặt.");
    void reloadCart();
  }, [cartConflict]);
  const latest = quoteQuery.data ?? held;

  if (!latest && quoteQuery.isPending)
    return (
      <div className="container">
        <Loading />
      </div>
    );
  if (!latest) {
    const code =
      quoteQuery.error instanceof OrderError ? quoteQuery.error.code : "";
    return blocked[code] ? (
      <Notice title="Không thể đặt hàng" text={blocked[code]!} />
    ) : (
      <div className="state-panel" role="alert">
        <h1>Chưa tải được đơn hàng</h1>
        <p>Vui lòng thử lại sau.</p>
        <button type="button" className="button primary" onClick={() => void quoteQuery.refetch()}>
          Thử lại
        </button>
        {voucherId && (
          <button type="button" className="button subtle" onClick={() => chooseVoucher("")}>
            Bỏ mã và thử lại
          </button>
        )}
        <Link className="button subtle" to="/products">
          Quay lại sản phẩm
        </Link>
      </div>
    );
  }

  const quote = latest;
  const quoteError =
    quoteQuery.error instanceof OrderError ? quoteQuery.error.code : "";
  const stale = Boolean(
    changed && quoteQuery.dataUpdatedAt <= changed.staleAt,
  );
  // Chỉ đặt được bằng báo giá đúng với lựa chọn hiện tại và chưa bị máy chủ bác.
  const quoting =
    !quoteQuery.isSuccess || quoteQuery.isFetching || stale || Boolean(synced?.busy);
  const quoteFailed = quoteQuery.isError && !quoteQuery.isFetching;
  const method: PaymentMethod =
    values.payment_method === "cod" ? "cod" : "stripe";
  const wallet = walletQuery.data ?? [];
  const walletFailed = walletQuery.isError && !walletQuery.isFetching;
  const voucherRefused = Boolean(voucherId) && voucherId === refusedVoucher;
  const voucherBlocked = Boolean(
    voucherId && (voucherRefused || !quote.voucher_applied || walletFailed),
  );
  const shortage = quote.items.some((item) => item.in_stock === false)
    ? blocked.OUT_OF_STOCK
    : "";

  async function pay(id: string) {
    const owner = { id: profile.id, email: profile.email ?? "" };
    try {
      await resumePayment(owner, id, navigate, scenario, screenSignal());
    } catch (error) {
      // Đơn không còn trả được: sang trang trạng thái thay vì mời mở lại.
      if (error instanceof PaymentClosedError) return navigate(`/checkout/result/${id}`);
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

  function requireAddressConfirmation() {
    // Giữ giỏ và bản nháp. Cùng mã địa chỉ vẫn phải chọn và báo giá lại.
    const draft = { ...values, record: "" };
    setPicked(undefined);
    setValues(draft);
    saveDraft(profile.id, selection, draft);
    void queryClient.invalidateQueries({ queryKey: quoteKey, exact: true, refetchType: "none" });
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
    if (!picked || !shipping || missing || outdated || quoting || addressRejected) return;
    if (voucherRefused) return;
    if (voucherBlocked) {
      setFailure(
        quote.voucher_reason ??
          "Voucher đã chọn chưa đủ điều kiện áp dụng. Vui lòng bỏ chọn hoặc đổi voucher khác.",
      );
      return;
    }
    setCartNotice("");
    const input = {
      cart_version: cartVersion,
      address_id: intact ? values.address_id : undefined,
      address_version: intact ? quote.address_version : undefined,
      items: selection.map((line) => ({
        ...line,
        expected_unit_price: quote.items.find(
          (item) => item.variant_id === line.variant_id,
        )!.unit_price,
      })),
      payment_method: method,
      recipient: {
        full_name: values.full_name.trim(),
        phone: values.phone.trim(),
        email: profile.email ?? undefined,
      },
      shipping_address: shipping,
      voucher_id: voucherId || null,
      expected_discount_amount: quote.discount_amount,
      expected_total: quote.total,
    };
    saveDraft(profile.id, selection, values);
    void guard(async () => {
      try {
        if (!(await confirmOwner())) return;
        const book = await listAddresses();
        // Phiên có thể đã đổi trong lúc đọc sổ: xác minh lại rồi mới dùng kết quả.
        const verified = await confirmOwner();
        if (!verified) return;
        queryClient.setQueryData(["addresses", profile.id], book);
        const current = book.find((a) => a.id === values.address_id);
        // Đã đổi hoặc bị xóa: màn hình tự báo và khóa nút, khách xác nhận lại.
        if (!current || !sameRecord(current, picked)) return;
        // Địa chỉ thiếu tên hoặc số điện thoại dùng dữ liệu hồ sơ. Dữ liệu
        // này có thể đã đổi trước khi máy chủ tạo phiên bản báo giá.
        if (intact && (
          (!current.recipient_name && verified.full_name !== profile.full_name) ||
          (!current.recipient_phone && verified.phone !== profile.phone)
        )) {
          setUser(verified);
          requireAddressConfirmation();
          return;
        }
      } catch {
        setFailure("Chưa kiểm tra được tài khoản và địa chỉ. Vui lòng thử lại.");
        return;
      }
      try {
        const key = idempotencyKey(profile.id, JSON.stringify(input));
        const order = await repository.createOrder(input, key);
        linkOrderKey(key, order.id);
        // Mã đã dùng cho đơn này, không tự chọn lại ở lần mua sau.
        saveDraft(profile.id, selection, { ...values, voucher_id: "" });
        // Đơn mới giữ hoặc dùng lượt: ví và đợt khuyến mãi phải đọc lại.
        void refreshWallet(queryClient, profile.id);
        void queryClient.invalidateQueries({ queryKey: ["promotions"] });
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
        if (!alive.current) return;
        if (order.checkout_eligible) await pay(order.id);
        else navigate(`/checkout/result/${order.id}`);
      } catch (error) {
        const code = error instanceof OrderError ? error.code : "";
        if (code === "CUSTOMER_CHANGED") {
          setFailure("Tài khoản đã thay đổi. Vui lòng kiểm tra lại trước khi đặt.");
          await confirmOwner().catch(() => {});
        } else if (code === "ADDRESS_CHANGED") {
          requireAddressConfirmation();
          const verified = await confirmOwner().catch(() => null);
          if (verified) {
            setUser(verified);
            void addressQuery.refetch();
          }
        } else if (code === "ADDRESS_INVALID") {
          setRejectedAddress(destinationId);
        } else if (code === "CART_CHANGED") {
          setCartNotice("Giỏ hàng đã thay đổi. Kiểm tra lại trước khi đặt.");
          await reloadCart();
        } else if (code === "PRICE_CHANGED") {
          setChanged({ before: quote, staleAt: quoteQuery.dataUpdatedAt });
          setFailure("Giá đã thay đổi. Kiểm tra lại trước khi đặt.");
          const fresh = error instanceof OrderError ? error.quote : undefined;
          if (fresh) queryClient.setQueryData(quoteKey, fresh);
          else void quoteQuery.refetch();
        } else if (error instanceof OrderError && error.fields) {
          setErrors(error.fields);
          const form = document.getElementById("checkout-form") as HTMLFormElement | null;
          (form?.elements.namedItem(Object.keys(error.fields)[0]) as HTMLInputElement | null)?.focus();
        } else if (code === "VOUCHER_UNAVAILABLE" || code === "VOUCHER_HELD") {
          setRefusedVoucher(voucherId);
          void walletQuery.refetch();
          setFailure(
            "Voucher đã chọn không còn hợp lệ hoặc đang được giữ ở đơn khác. Tổng tiền đang hiển thị không còn hiệu lực, vui lòng đổi hoặc bỏ mã.",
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
      readOnly={locked}
      error={errors[name]}
      onChange={(event) => {
        const next = { ...values, [name]: event.target.value };
        setValues(next);
        saveDraft(profile.id, selection, next);
        setEdited((current) => ({ ...current, [name]: true }));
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
                selected={picked}
                missing={missing}
                recipient={values}
                onSelect={(chosen) => {
                  // Chọn lại đúng bản ghi chưa đổi thì giữ phần khách sửa tay.
                  if (chosen.id === values.address_id && !missing && picked && sameRecord(chosen, picked))
                    return;
                  setPicked(chosen);
                  setEdited({ full_name: false, phone: false });
                  setErrors({});
                  const next = {
                    ...values,
                    address_id: chosen.id,
                    record: snapshotOf(chosen),
                    full_name: nameOf(chosen),
                    phone: phoneOf(chosen),
                  };
                  setValues(next);
                  saveDraft(profile.id, selection, next);
                }}
                locked={locked}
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
              <Link
                to="/promotions"
                style={{ fontSize: "0.9rem" }}
                onClick={() => saveDraft(profile.id, selection, values)}
              >
                Thu thập thêm voucher →
              </Link>
            </div>
            <select
              aria-label="Chọn voucher trong ví"
              disabled={locked}
              value={voucherId}
              onChange={(e) => chooseVoucher(e.target.value)}
              style={{
                width: "100%",
                padding: "10px 12px",
                borderRadius: "8px",
                border: "1px solid #d1d5db",
                background: "#fff",
              }}
            >
              <option value="">— Không dùng voucher —</option>
              {voucherId && walletQuery.isSuccess && !wallet.some((v) => v.id === voucherId) && (
                <option value={voucherId}>Mã đã chọn không còn trong ví</option>
              )}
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
            {walletFailed && (
              <p className="form-alert" role={voucherId ? "alert" : "status"} style={{ marginTop: "8px" }}>
                Chưa tải được ví voucher.{" "}
                <button type="button" className="link-button" disabled={locked} onClick={() => void walletQuery.refetch()}>
                  Thử lại
                </button>{" "}
                {voucherId && (
                  <button type="button" className="link-button" disabled={locked} onClick={() => chooseVoucher("")}>
                    Tiếp tục không dùng mã
                  </button>
                )}
              </p>
            )}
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
              disabled={locked}
              aria-labelledby="payment-title"
            >
              {(
                [
                  [
                    "stripe",
                    "Thẻ qua Stripe Sandbox (VND)",
                    "Stripe thử nghiệm: chỉ dùng thẻ test, không trừ tiền thật.",
                    <CardIcon />,
                  ],
                  [
                    "cod",
                    "Thanh toán khi nhận hàng (COD)",
                    "Trả tiền mặt cho người giao hàng khi nhận hàng.",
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
                    onChange={() => {
                      const next = { ...values, payment_method: value };
                      setValues(next);
                      saveDraft(profile.id, selection, next);
                    }}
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
        <CheckoutSummary
          quote={quote}
          previous={stale ? undefined : changed?.before}
        >
          {(failure || soldOut || shortage || cartNotice || blocked[quoteError]) && (
            <p className="form-alert" role="alert">
              {soldOut || blocked[quoteError] || shortage || failure || cartNotice}
            </p>
          )}
          {unconfirmed && (
            <p className="form-alert" role="alert">
              Địa chỉ trong bản nháp đã thay đổi hoặc chưa đối chiếu được. Bấm “Đổi” và chọn lại.
            </p>
          )}
          {outdated && (
            <p className="form-alert" role="alert">
              Địa chỉ đã được thay đổi ở nơi khác. Bấm “Đổi” và chọn lại để xác nhận thông tin mới.
            </p>
          )}
          {addressRejected && (
            <p className="form-alert" role="alert">
              Địa chỉ này không còn hợp lệ. Hãy đổi hoặc thêm địa chỉ khác.
            </p>
          )}
          {!orderId && quoteFailed && !blocked[quoteError] && !cartConflict && (
            <p className="form-alert" role="alert">
              Chưa cập nhật được giá.{" "}
              <button
                type="button"
                className="link-button"
                onClick={() => void quoteQuery.refetch()}
              >
                Thử lại
              </button>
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
                  busy ||
                  quoting ||
                  Boolean(soldOut || shortage) ||
                  !picked ||
                  missing ||
                  outdated ||
                  addressRejected ||
                  voucherBlocked
                }
              >
                {!quoteFailed && (stale || (quoting && latest))
                  ? "Đang cập nhật giá"
                  : busy
                  ? "Đang tạo đơn..."
                  : earlier
                    ? "Đặt đơn mới"
                    : changed
                      ? "Xác nhận giá mới và đặt hàng"
                      : "Xác nhận đặt hàng"}
              </button>
              {addressQuery.isSuccess && !picked && !unconfirmed && (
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
