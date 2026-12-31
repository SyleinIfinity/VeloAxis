import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { saveAddress, type Address, type AddressInput } from "./api";
import { LocationSelector } from "./LocationSelector";
import "./account-modules.css";

export function AddressForm({
  address,
  close,
  saved,
}: {
  address: Address | null;
  close: () => void;
  saved: (address: Address) => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState<AddressInput>({
    recipient_name: address?.recipient_name ?? "",
    recipient_phone: address?.recipient_phone ?? "",
    address_line: address?.address_line ?? "",
    province_code: address?.province_code ?? "",
    ward_code: address?.ward_code ?? "",
  });
  const mutation = useMutation({
    mutationFn: () =>
      saveAddress(
        {
          ...value,
          recipient_name: value.recipient_name?.trim() || null,
          recipient_phone: value.recipient_phone?.trim() || null,
        },
        address?.id,
      ),
    onSuccess: async (result) => {
      if(!dialog.current?.open)return;
      await saved(result);
      close();
    },
  });
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!mutation.isPending) mutation.mutate();
  }
  return (
    <dialog
      ref={dialog}
      className="address-dialog"
      aria-labelledby="address-form-title"
      onClose={close}
      onCancel={(e) => {
        if (mutation.isPending) e.preventDefault();
      }}
    >
      <form onSubmit={submit}>
        <h2 id="address-form-title">
          {address ? "Sửa địa chỉ giao hàng" : "Thêm địa chỉ giao hàng"}
        </h2>
        <label htmlFor="recipient-name">Tên người nhận</label>
        <input
          autoFocus
          id="recipient-name"
          maxLength={150}
          placeholder="VD: Nguyễn Văn A (bỏ trống nếu là bạn)"
          value={value.recipient_name ?? ""}
          onChange={(e) =>
            setValue({ ...value, recipient_name: e.target.value })
          }
          disabled={mutation.isPending}
        />
        <label htmlFor="recipient-phone">Số điện thoại người nhận</label>
        <input
          type="tel" id="recipient-phone"
          maxLength={20}
          placeholder="0905xxxxxx"
          value={value.recipient_phone ?? ""}
          onChange={(e) =>
            setValue({ ...value, recipient_phone: e.target.value })
          }
          disabled={mutation.isPending}
        />
        <label htmlFor="address-line">Số nhà, đường</label>
        <input
          id="address-line"
          required
          minLength={3}
          maxLength={300}
          value={value.address_line}
          onChange={(e) => setValue({ ...value, address_line: e.target.value })}
          disabled={mutation.isPending}
        />
        <LocationSelector
          value={value}
          onChange={(codes) => setValue({ ...value, ...codes })}
          disabled={mutation.isPending}
        />
        {mutation.isError && (
          <p role="alert" className="form-alert">
            {mutation.error.message}
          </p>
        )}
        <div className="account-actions">
          <button
            type="button"
            className="button subtle"
            disabled={mutation.isPending}
            onClick={close}
          >
            Đóng
          </button>
          <button
            className="button primary"
            disabled={mutation.isPending || !value.ward_code}
          >
            {mutation.isPending ? "Đang lưu…" : "Lưu địa chỉ"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
