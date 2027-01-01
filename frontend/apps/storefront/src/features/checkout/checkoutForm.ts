import type { CartLine } from "@veloaxis/domain/order-model";

export function parseSelection(params: URLSearchParams): CartLine | null {
  const variant_id = params.get("variant_id") ?? "";
  const raw = params.get("quantity") ?? "";
  const quantity = Number(raw);
  return variant_id &&
    /^\d+$/.test(raw) &&
    Number.isSafeInteger(quantity) &&
    quantity > 0
    ? { variant_id, quantity }
    : null;
}

export const emptyForm = {
  full_name: "",
  phone: "",
  address_id: "",
  payment_method: "",
  voucher_id: "",
  // Nội dung bản ghi địa chỉ lúc khách xác nhận, để đối chiếu khi khôi phục nháp.
  record: "",
};
export type CheckoutValues = typeof emptyForm;
export type CheckoutErrors = Partial<Record<keyof CheckoutValues, string>>;

// Cùng luật với normalize_vn_phone của backend.
const vnPhone = /^(0(3[2-9]|5[25689]|7[06-9]|8[1-9]|9[0-46-9])\d{7}|02\d{9})$/;

export function validate(values: CheckoutValues): CheckoutErrors {
  const errors: CheckoutErrors = {};
  if (values.full_name.trim().length < 2) errors.full_name = "Nhập họ và tên.";
  if (!vnPhone.test(values.phone.replace(/[\s.-]/g, "").replace(/^\+84/, "0")))
    errors.phone = "Nhập số điện thoại Việt Nam hợp lệ.";
  return errors;
}

const keyStorage = "veloaxis.checkout.keys";
const draftStorage = "veloaxis.checkout.draft";

function readMap<T>(name: string): Record<string, T> {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(name) ?? "null");
    if (value && typeof value === "object")
      return value as Record<string, T>;
  } catch {
    // Bỏ qua giá trị hỏng.
  }
  return {};
}
const writeMap = (name: string, value: object) =>
  sessionStorage.setItem(name, JSON.stringify(value));

type KeyEntry = { key: string; orderId?: string };

// Mỗi nội dung đơn giữ một key riêng, kể cả sau khi bấm Back.
export function idempotencyKey(ownerId: string, payload: string): string {
  const keys = readMap<KeyEntry>(keyStorage);
  const fingerprint = `${ownerId}:${payload}`;
  const saved = keys[fingerprint]?.key;
  if (typeof saved === "string") return saved;
  const key = crypto.randomUUID();
  writeMap(keyStorage, { ...keys, [fingerprint]: { key } });
  return key;
}

export function linkOrderKey(key: string, orderId: string) {
  const keys = readMap<KeyEntry>(keyStorage);
  for (const entry of Object.values(keys))
    if (entry?.key === key) entry.orderId = orderId;
  writeMap(keyStorage, keys);
}

// Chỉ bỏ key của đúng đơn đã kết thúc.
export function forgetOrderKey(orderId: string) {
  const keys = readMap<KeyEntry>(keyStorage);
  writeMap(
    keyStorage,
    Object.fromEntries(
      Object.entries(keys).filter(([, entry]) => entry?.orderId !== orderId),
    ),
  );
}

const draftId = (ownerId: string, lines: CartLine[]) =>
  `${ownerId}:${lines.map((l) => `${l.variant_id}:${l.quantity}`).join(",")}`;

export function saveDraft(
  ownerId: string,
  selection: CartLine[],
  values: CheckoutValues,
) {
  writeMap(draftStorage, {
    ...readMap<CheckoutValues>(draftStorage),
    [draftId(ownerId, selection)]: values,
  });
}

export function loadDraft(
  ownerId: string,
  selection: CartLine[],
): Partial<CheckoutValues> {
  const draft = readMap<Record<string, unknown>>(draftStorage)[
    draftId(ownerId, selection)
  ];
  return Object.fromEntries(
    Object.entries(draft ?? {}).filter(
      ([name, value]) => name in emptyForm && typeof value === "string",
    ),
  );
}
