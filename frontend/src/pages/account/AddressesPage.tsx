import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useOutletContext } from "react-router";
import { AUTH_ME_QUERY_KEY } from "../../features/auth/AuthContext";
import type { UserMe } from "../../features/auth/api";
import {
  defaultAddress,
  deleteAddress,
  listAddresses,
  saveAddress,
  type Address,
  type AddressInput,
} from "../../features/account/api";
import { LocationSelector } from "../../features/account/LocationSelector";
import { ErrorState, Loading } from "../../shared/ui/States";
import "../../features/account/account-modules.css";

function AddressForm({
  address,
  close,
  saved,
}: {
  address: Address | null;
  close: () => void;
  saved: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState<AddressInput>({
    address_line: address?.address_line ?? "",
    province_code: address?.province_code ?? "",
    ward_code: address?.ward_code ?? "",
  });
  const mutation = useMutation({
    mutationFn: () => saveAddress(value, address?.id),
    onSuccess: async () => {
      await saved();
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

export function AddressesPage() {
  const user = useOutletContext<UserMe>();
  const client = useQueryClient();
  const key = ["addresses", user.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => listAddresses(signal),
  });
  const [editing, setEditing] = useState<Address | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Address | null>(null);
  const confirm = useRef<HTMLDialogElement>(null);
  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: key }),
      client.invalidateQueries({ queryKey: AUTH_ME_QUERY_KEY }),
    ]);
  }
  const mutation = useMutation({
    mutationFn: async ({
      id,
      action,
    }: {
      id: string;
      action: "default" | "delete";
    }) => {
      if (action === "default") await defaultAddress(id);
      else await deleteAddress(id);
    },
    onSuccess: async () => {
      await refresh();
      confirm.current?.close();
      setDeleting(null);
    },
  });
  useEffect(() => {
    document.title = "Sổ địa chỉ | VeloAxis";
  }, []);
  return (
    <>
      <div className="account-section-head">
        <h1 className="account-heading">Sổ địa chỉ</h1>
        <button className="button primary" onClick={() => setEditing(null)}>
          + Thêm địa chỉ
        </button>
      </div>
      {mutation.isError && (
        <p role="alert" className="form-alert">
          {mutation.error.message}
        </p>
      )}
      {query.isPending ? (
        <Loading label="Đang tải địa chỉ" />
      ) : query.isError ? (
        <ErrorState
          title="Chưa tải được địa chỉ"
          retry={() => void query.refetch()}
        />
      ) : !query.data.length ? (
        <p className="address-empty">Chưa có địa chỉ nào.</p>
      ) : (
        <div className="address-list">
          {query.data.map((address) => (
            <article className="address-card" key={address.id}>
              <div>
                <h2>{address.address_line}</h2>
                <p>
                  {[address.ward_name, address.province_name]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                {address.is_default && (
                  <span className="default-badge">Mặc định</span>
                )}
              </div>
              <div className="account-actions">
                <button
                  className="button subtle"
                  disabled={mutation.isPending}
                  onClick={() => setEditing(address)}
                >
                  Sửa
                </button>
                {!address.is_default && (
                  <button
                    className="button subtle"
                    disabled={mutation.isPending}
                    onClick={() =>
                      mutation.mutate({ id: address.id, action: "default" })
                    }
                  >
                    Đặt mặc định
                  </button>
                )}
                <button
                  className="button subtle"
                  disabled={mutation.isPending}
                  onClick={() => {
                    setDeleting(address);
                    confirm.current?.showModal();
                  }}
                >
                  Xóa
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing !== undefined && (
        <AddressForm
          address={editing}
          close={() => setEditing(undefined)}
          saved={refresh}
        />
      )}
      <dialog
        ref={confirm}
        className="address-dialog"
        aria-labelledby="delete-address-title"
        onCancel={(e) => {
          if (mutation.isPending) e.preventDefault();
        }}
      >
        <h2 id="delete-address-title">Xóa địa chỉ?</h2>
        <p>{deleting?.address_line}</p>
        <div className="account-actions">
          <button
            className="button subtle"
            disabled={mutation.isPending}
            onClick={() => confirm.current?.close()}
          >
            Giữ lại
          </button>
          <button
            className="button primary"
            disabled={mutation.isPending}
            onClick={() =>
              deleting && mutation.mutate({ id: deleting.id, action: "delete" })
            }
          >
            Xác nhận xóa
          </button>
        </div>
      </dialog>
    </>
  );
}
