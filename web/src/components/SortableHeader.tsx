import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useI18n } from "@/i18n";
import type { SortDir, SortState } from "@/lib/sort";

export function SortableHeader({
  label,
  sortKey,
  sort,
  onToggle,
  defaultDir = "desc",
  align = "left",
  className,
}: {
  label: string;
  sortKey: string;
  sort: SortState;
  onToggle: (key: string, defaultDir?: SortDir) => void;
  defaultDir?: SortDir;
  align?: "left" | "right";
  className?: string;
}) {
  const { t } = useI18n();
  const active = sort.key === sortKey;
  const aria = t("按 {field} 排序", { field: label });
  return (
    <button
      type="button"
      className={cn("sort-btn", active && "active", align === "right" && "right", className)}
      onClick={() => onToggle(sortKey, defaultDir)}
      aria-label={aria}
      aria-pressed={active}
      title={active ? `${aria} · ${sort.dir === "asc" ? t("升序") : t("降序")}` : aria}
    >
      <span className="min-w-0 truncate">{label}</span>
      {active ? (
        sort.dir === "asc" ? <ArrowUp className="sort-ico" aria-hidden="true" /> : <ArrowDown className="sort-ico" aria-hidden="true" />
      ) : (
        <ChevronsUpDown className="sort-ico" aria-hidden="true" />
      )}
    </button>
  );
}
