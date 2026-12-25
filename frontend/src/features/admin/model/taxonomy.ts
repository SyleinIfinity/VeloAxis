import type { AdminCategory } from "./admin";

export const catalogTabs = ["categories", "brands"] as const;
export type CatalogTab = (typeof catalogTabs)[number];

export function resolveCatalogTab(value: string | null): CatalogTab {
  return value === "brands" ? "brands" : "categories";
}

export function taxonomySlug(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function validateTaxonomySlug(
  entries: readonly { id: string; slug: string }[],
  draft: { id: string; slug: string },
): string {
  if (!draft.slug || taxonomySlug(draft.slug) !== draft.slug) {
    return "Đường dẫn không hợp lệ. Hãy nhập chữ cái, số hoặc dấu gạch nối trong Tùy chọn đường dẫn.";
  }
  if (entries.some((item) => item.id !== draft.id && item.slug === draft.slug)) {
    return "Đường dẫn đã được sử dụng. Hãy chọn đường dẫn khác trong Tùy chọn đường dẫn.";
  }
  return "";
}

// Walk parent links instead of recursive descendants so corrupt preview data
// cannot cause infinite recursion. A valid parent cannot lead back to the draft.
export function validateCategoryParent(
  categories: readonly AdminCategory[],
  draft: AdminCategory,
): string {
  // Changing kind must not invalidate a direct child's existing parent link.
  if (categories.some((item) => item.parentId === draft.id && item.kind !== draft.kind)) {
    return "Danh mục con phải cùng loại. Hãy chuyển danh mục con trước khi đổi loại.";
  }
  return validateParentChain(categories, draft, draft.parentId);
}

function validateParentChain(
  categories: readonly AdminCategory[],
  draft: AdminCategory,
  parentId: string | null,
): string {
  const byId = new Map(categories.map((item) => [item.id, item]));
  const visited = new Set([draft.id]);
  while (parentId !== null) {
    if (visited.has(parentId)) return "Không thể chọn chính danh mục hoặc tạo vòng lặp danh mục cha–con.";
    visited.add(parentId);
    const parent = byId.get(parentId);
    if (!parent) return "Danh mục cha không còn tồn tại.";
    if (parent.kind !== draft.kind) return "Danh mục cha phải cùng loại.";
    parentId = parent.parentId;
  }
  return "";
}

export function categoryParentOptions(
  categories: readonly AdminCategory[],
  draft: AdminCategory,
): AdminCategory[] {
  return categories
    .filter((candidate) => !validateParentChain(categories, draft, candidate.id))
    .sort(compareCategories);
}

function compareCategories(a: AdminCategory, b: AdminCategory): number {
  return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "vi");
}

export function categoryHierarchy(categories: readonly AdminCategory[]): { item: AdminCategory; depth: number }[] {
  const ordered = [...categories].sort(compareCategories);
  const ids = new Set(ordered.map((item) => item.id));
  const children = new Map<string, AdminCategory[]>();
  for (const item of ordered) {
    if (item.parentId === null) continue;
    const siblings = children.get(item.parentId) ?? [];
    siblings.push(item);
    children.set(item.parentId, siblings);
  }
  const visited = new Set<string>();
  const rows: { item: AdminCategory; depth: number }[] = [];
  function visit(item: AdminCategory, depth: number) {
    if (visited.has(item.id)) return;
    visited.add(item.id);
    rows.push({ item, depth });
    for (const child of children.get(item.id) ?? []) visit(child, depth + 1);
  }
  for (const item of ordered) {
    if (item.parentId === null || !ids.has(item.parentId)) visit(item, 0);
  }
  // Still show orphaned/cyclic legacy entries, once each, so they can be repaired.
  for (const item of ordered) visit(item, 0);
  return rows;
}
