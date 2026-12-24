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
    address_line: address?.address_line ?? "",
    province_code: address?.province_code ?? "",
    ward_code: address?.ward_code ?? "",
  });
  const mutation = useMutation({
    mutationFn: () => saveAddress(value, address?.id),
    onSuccess: async (result) => {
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
          {address ? "Sửa địa chỉ" : "Thêm địa chỉ"}
        </h2>
        <label htmlFor="address-line">Số nhà, đường</label>
        <input
          autoFocus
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
