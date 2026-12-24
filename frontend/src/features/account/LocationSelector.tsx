import { useId, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { listLocations } from "./api";

export interface LocationValue {
  province_code: string;
  ward_code: string;
}
export const locationSearchKey = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

function SearchSelect({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { code: string; name: string }[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const [search, setSearch] = useState("");
  const filtered = options.filter(
    (o) =>
      o.code === value ||
      locationSearchKey(o.name).includes(locationSearchKey(search)),
  );
  return (
    <div className="location-select">
      <label htmlFor={`${id}-search`}>Tìm {label.toLowerCase()}</label>
      <input
        id={`${id}-search`}
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        disabled={disabled}
        placeholder="Nhập tên có hoặc không dấu"
      />
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        required
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setSearch("");
        }}
        disabled={disabled}
      >
        <option value="">Chọn {label.toLowerCase()}</option>
        {filtered.map((o) => (
          <option key={o.code} value={o.code}>
            {o.name}
          </option>
        ))}
      </select>
      {filtered.length === 0 && !disabled && (
        <small>Không tìm thấy kết quả.</small>
      )}
    </div>
  );
}

/** Controlled two-level selector; checkout can reuse codes without parsing labels. */
export function LocationSelector({
  value,
  onChange,
  disabled,
}: {
  value: LocationValue;
  onChange: (value: LocationValue) => void;
  disabled?: boolean;
}) {
  const query = useQuery({
    queryKey: ["locations"],
    queryFn: ({ signal }) => listLocations(signal),
    staleTime: 86_400_000,
  });
  const provinces = query.data ?? [];
  const wards =
    provinces.find((p) => p.code === value.province_code)?.wards ?? [];
  return (
    <div className="location-fields">
      {query.isPending && <p role="status">Đang tải tỉnh/phường…</p>}
      {query.isError && (
        <div role="alert">
          <p>{query.error.message}</p>
          <button type="button" onClick={() => void query.refetch()}>
            Thử lại
          </button>
        </div>
      )}
      <SearchSelect
        label="Tỉnh/Thành phố"
        options={provinces}
        value={value.province_code}
        disabled={disabled || !query.isSuccess}
        onChange={(code) => onChange({ province_code: code, ward_code: "" })}
      />
      <SearchSelect
        key={value.province_code}
        label="Phường/Xã"
        options={wards}
        value={value.ward_code}
        disabled={disabled || !value.province_code || !query.isSuccess}
        onChange={(code) => onChange({ ...value, ward_code: code })}
      />
    </div>
  );
}
