import { useCallback, useMemo, useState } from "react";

export type SortDir = "asc" | "desc";

export interface SortState {
  key: string;
  dir: SortDir;
}

export function useSort(initialKey = "", initialDir: SortDir = "desc") {
  const [sort, setSort] = useState<SortState>({ key: initialKey, dir: initialDir });
  const toggleSort = useCallback((key: string, defaultDir: SortDir = "desc") => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: defaultDir },
    );
  }, []);
  return { sort, toggleSort };
}

type SortValue = string | number | null | undefined;

export function sortItems<T>(
  items: T[],
  sort: SortState,
  getters: Record<string, (item: T) => SortValue>,
): T[] {
  const get = getters[sort.key];
  if (!sort.key || !get) return items;
  const factor = sort.dir === "asc" ? 1 : -1;
  return [...items].sort((a, b) => {
    const av = get(a);
    const bv = get(b);
    const aEmpty = av === null || av === undefined || av === "";
    const bEmpty = bv === null || bv === undefined || bv === "";
    if (aEmpty && bEmpty) return 0;
    if (aEmpty) return 1;
    if (bEmpty) return -1;
    if (typeof av === "number" && typeof bv === "number") return (av - bv) * factor;
    return String(av).localeCompare(String(bv), undefined, { numeric: true, sensitivity: "base" }) * factor;
  });
}

export function useSorted<T>(
  items: T[],
  sort: SortState,
  getters: Record<string, (item: T) => SortValue>,
) {
  return useMemo(() => sortItems(items, sort, getters), [items, sort, getters]);
}
