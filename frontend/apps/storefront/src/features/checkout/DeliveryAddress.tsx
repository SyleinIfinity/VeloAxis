import { useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { PinIcon } from "../../shared/ui/icons";
import { AddressForm } from "../account/AddressForm";
import type { Address } from "../account/api";
import { AUTH_ME_QUERY_KEY } from "../auth/AuthContext";

export const formatAddress = (address: Address) =>
  [address.address_line, address.ward_name, address.province_name]
    .filter(Boolean)
    .join(", ");

export function DeliveryAddress({
  ownerId,
  addresses,
  selected,
  missing,
  recipient,
  onSelect,
  locked,
}: {
  ownerId: string;
  addresses: Address[];
  selected?: Address;
  /** Bản ghi đang chọn đã bị xóa khỏi sổ địa chỉ. */
  missing: boolean;
  recipient: { full_name: string; phone: string };
  onSelect: (address: Address) => void;
  locked: boolean;
}) {
  const client = useQueryClient();
  const picker = useRef<HTMLDialogElement>(null);
  const [choice, setChoice] = useState("");
  const [adding, setAdding] = useState(false);

  async function added(address: Address) {
    const key = ["addresses", ownerId];
    client.setQueryData<Address[]>(key, (list = []) => [...list, address]);
    onSelect(address);
    await Promise.all([
      client.invalidateQueries({ queryKey: key }),
      client.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }),
    ]);
  }

  return (
    <div className="delivery-row">
      <PinIcon />
      <div data-testid="delivery-address">
        <strong>Địa chỉ nhận hàng</strong>
        {selected ? (
          <>
            <p>
              <b>{recipient.full_name}</b> · {recipient.phone}
            </p>
            <p>{formatAddress(selected)}</p>
          </>
        ) : (
          <p>Chưa thêm địa chỉ</p>
        )}
        {missing && (
          <p className="form-alert" role="alert">
            Địa chỉ đã chọn không còn trong sổ. Vui lòng chọn lại.
          </p>
        )}
      </div>
      {!locked && (
        <button
          type="button"
          className="link-button"
          onClick={() => {
            if (!addresses.length) return setAdding(true);
            setChoice(missing ? "" : (selected?.id ?? ""));
            picker.current?.showModal();
          }}
        >
          {addresses.length ? "Đổi" : "+ Thêm địa chỉ"}
        </button>
      )}
      <dialog ref={picker} className="address-dialog" aria-labelledby="picker-title">
        <h2 id="picker-title">Chọn địa chỉ nhận hàng</h2>
        <div className="address-options">
          {addresses.map((address) => (
            <label key={address.id}>
              <input
                type="radio"
                name="delivery-address"
                checked={choice === address.id}
                onChange={() => setChoice(address.id)}
              />
              <span>
                {(address.recipient_name || address.recipient_phone) && (
                  <strong>
                    {[address.recipient_name, address.recipient_phone]
                      .filter(Boolean)
                      .join(" · ")}
                    <br />
                  </strong>
                )}
                {formatAddress(address)}
                {address.is_default && <span className="default-badge">Mặc định</span>}
              </span>
            </label>
          ))}
        </div>
        <button
          type="button"
          className="link-button"
          onClick={() => {
            picker.current?.close();
            setAdding(true);
          }}
        >
          Thêm địa chỉ
        </button>
        <div className="account-actions">
          <button type="button" className="button subtle" onClick={() => picker.current?.close()}>
            Đóng
          </button>
          <button
            type="button"
            className="button primary"
            disabled={!choice}
            onClick={() => {
              const chosen = addresses.find((a) => a.id === choice);
              picker.current?.close();
              if (chosen) onSelect(chosen);
            }}
          >
            Dùng địa chỉ này
          </button>
        </div>
      </dialog>
      {adding && (
        <AddressForm address={null} close={() => setAdding(false)} saved={added} />
      )}
    </div>
  );
}
