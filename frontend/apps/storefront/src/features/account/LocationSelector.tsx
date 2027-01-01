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
  const [open, setOpen] = useState(false);
  const [index, highlight] = useState(-1);
  const filtered = options.filter((o) =>
    locationSearchKey(o.name).includes(locationSearchKey(search.trim())),
  );
  function choose(option: (typeof options)[number]) {
    if (!option) return;
    onChange(option.code);
    setSearch("");
    setOpen(false);
    highlight(-1);
  }
  return (
    <div className="location-select">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        role="combobox"
        aria-expanded={open}
        aria-controls={id + "-list"}
        aria-autocomplete="list"
        aria-activedescendant={
          open && index >= 0 ? id + "-" + index : undefined
        }
        required
        autoComplete="off"
        disabled={disabled}
        placeholder="Gõ để tìm và chọn"
        value={options.find((o) => o.code === value)?.name ?? search}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => {
          onChange("");
          setSearch(e.target.value);
          highlight(-1);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape" && open) {
            e.preventDefault();
            e.stopPropagation();
            setOpen(false);
          }
          if (e.key === "Enter" && open) {
            e.preventDefault();
            choose(filtered[Math.max(index, 0)]);
          }
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            const next =
              e.key === "ArrowDown"
                ? Math.min(index + 1, filtered.length - 1)
                : Math.max(0, index - 1);
            highlight(next);
            document
              .getElementById(id + "-" + next)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      <div role="listbox" hidden={!open} id={id + "-list"} aria-label={"Kết quả "+label}>
        {filtered.map((option, i) => (
          <div
            role="option"
            id={id + "-" + i}
            key={option.code}
            aria-selected={index === i || value === option.code}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(option)}
          >
            {option.name}
          </div>
        ))}
      </div>
      {open && !filtered.length && <small>Không tìm thấy kết quả.</small>}
      {!open && search && !value && (
        <small role="alert">Hãy chọn một kết quả trong danh sách.</small>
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
