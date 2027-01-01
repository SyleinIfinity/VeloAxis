export type Json =
  string | number | boolean | null | Json[] | { [key: string]: Json };
export type CategoryNode = {
  id: string;
  name: string;
  kind: string;
  parent_id: string | null;
  sort_order: number;
};
export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}
export function descendants(nodes: CategoryNode[], id?: string) {
  const found = new Set<string>(id ? [id] : []);
  let changed = true;
  while (changed) {
    changed = false;
    for (const row of nodes)
      if (row.parent_id && found.has(row.parent_id) && !found.has(row.id)) {
        found.add(row.id);
        changed = true;
      }
  }
  return found;
}
export function parentChoices<T extends CategoryNode>(
  nodes: T[],
  kind: string,
  id?: string,
) {
  const excluded = descendants(nodes, id);
  return nodes.filter((row) => row.kind === kind && !excluded.has(row.id));
}
export function categoryTree<T extends CategoryNode>(nodes: T[]) {
  const ordered = [...nodes].sort(
    (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "vi"),
  );
  const visited = new Set<string>();
  const result: { row: T; depth: number }[] = [];
  function walk(row: T, depth: number) {
    if (visited.has(row.id)) return;
    visited.add(row.id);
    result.push({ row, depth });
    ordered
      .filter((x) => x.parent_id === row.id && x.kind === row.kind)
      .forEach((x) => walk(x, depth + 1));
  }
  ordered
    .filter(
      (x) =>
        !x.parent_id ||
        !ordered.some((y) => y.id === x.parent_id && y.kind === x.kind),
    )
    .forEach((x) => walk(x, 0));
  ordered.forEach((x) => walk(x, 0)); // malformed legacy cycles cannot hang rendering
  return result;
}
export function isRecord(value: Json): value is Record<string, Json> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}
export function normalizeObject(value: unknown): Record<string, Json> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, Json>)
    : {};
}
export function normalizedOptions(
  color: string,
  size: string,
  options: Record<string, Json>,
) {
  const parts = [
    color.trim() && "color=" + color.trim().toLowerCase(),
    size.trim() && "size=" + size.trim().toLowerCase(),
  ];
  // The server owns canonical option_key. Primitive options can be compared exactly here.
  for (const k of Object.keys(options).sort()) {
    const val = options[k];
    if (val != null && typeof val === "object") return undefined;
    const text = String(val === null ? "None" : val)
      .trim()
      .toLowerCase();
    if (text) parts.push(k.trim().toLowerCase() + "=" + text);
  }
  return parts.filter(Boolean).join("|") || "DEFAULT";
}
export function positivePrice(value: number) {
  return Number.isSafeInteger(value) && value > 0;
}
export function validStockDelta(
  onHand: number,
  reserved: number,
  delta: number,
) {
  return (
    Number.isSafeInteger(delta) &&
    delta !== 0 &&
    onHand + delta >= reserved &&
    onHand + delta <= 2147483647
  );
}
export function imageAssignments<
  T extends { asset_id: string; is_primary?: boolean },
>(images: T[]) {
  if (
    images.length > 50 ||
    images.some((x) => !x.asset_id) ||
    new Set(images.map((x) => x.asset_id)).size !== images.length ||
    images.filter((x) => x.is_primary).length > 1
  )
    throw new Error(
      "Thư viện cần ảnh hợp lệ, không trùng, tối đa 50 ảnh và một ảnh chính.",
    );
  return images.map((image, sort_order) => ({ ...image, sort_order }));
}

export function validJson(value: Json): boolean {
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(validJson);
  if (isRecord(value)) return Object.values(value).every(validJson);
  return true;
}

export function skuCombinations(
  colors: string,
  sizes: string,
  optionName: string,
  optionValues: string,
) {
  const split = (value: string) => [
    ...new Set(
      value
        .split(",")
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ];
  const c = split(colors),
    s = split(sizes),
    o = split(optionValues),
    name = optionName.trim();
  if (o.length && !name) throw new Error("Nhập tên tùy chọn.");
  if (name && !o.length) throw new Error("Nhập giá trị tùy chọn.");
  const count =
    Math.max(1, c.length) * Math.max(1, s.length) * Math.max(1, o.length);
  if (count > 50)
    throw new Error("Tối đa 50 tổ hợp mỗi lần. Chia thành nhóm nhỏ hơn.");
  return (c.length ? c : [""]).flatMap((color) =>
    (s.length ? s : [""]).flatMap((size) =>
      (o.length ? o : [""]).map((option) => ({
        color,
        size,
        options: name ? { [name]: option } : {},
      })),
    ),
  );
}
