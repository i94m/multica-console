import { Badge } from "@/components/ui/badge";

const statusMap: Record<string, { label: string; cls: string; dot: string }> = {
  completed: { label: "已完成", cls: "border border-emerald-600/15 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  failed: { label: "失败", cls: "border border-red-600/15 bg-red-50 text-danger", dot: "bg-red-500" },
  cancelled: { label: "已取消", cls: "border border-black/[0.06] bg-black/[0.04] text-ink-muted", dot: "bg-ink-faint" },
  running: { label: "运行中", cls: "border border-sky-600/15 bg-sky-50 text-sky-700", dot: "bg-sky-500 animate-pulse" },
  queued: { label: "排队中", cls: "border border-amber-600/15 bg-amber-50 text-warning", dot: "bg-amber-500" },
  dispatched: { label: "已派发", cls: "border border-sky-600/15 bg-sky-50 text-sky-700", dot: "bg-sky-500" },
  waiting_local_directory: { label: "等待目录", cls: "border border-amber-600/15 bg-amber-50 text-warning", dot: "bg-amber-500" },
  deferred: { label: "延迟", cls: "border border-amber-600/15 bg-amber-50 text-warning", dot: "bg-amber-500" },
  online: { label: "在线", cls: "border border-emerald-600/15 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  offline: { label: "离线", cls: "border border-black/[0.06] bg-black/[0.04] text-ink-muted", dot: "bg-ink-faint" },
  idle: { label: "空闲", cls: "border border-emerald-600/15 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  working: { label: "工作中", cls: "border border-sky-600/15 bg-sky-50 text-sky-700", dot: "bg-sky-500 animate-pulse" },
  archived: { label: "已归档", cls: "border border-black/[0.06] bg-black/[0.04] text-ink-muted", dot: "bg-ink-faint" },
  owner: { label: "Owner", cls: "border border-violet-600/15 bg-violet-50 text-violet-700", dot: "bg-violet-500" },
  admin: { label: "Admin", cls: "border border-sky-600/15 bg-sky-50 text-sky-700", dot: "bg-sky-500" },
  member: { label: "Member", cls: "border border-black/[0.06] bg-black/[0.04] text-ink-soft", dot: "bg-ink-faint" },
  guest: { label: "Guest", cls: "border border-black/[0.05] bg-black/[0.03] text-ink-muted", dot: "bg-ink-faint" },
  backlog: { label: "Backlog", cls: "border border-black/[0.06] bg-black/[0.04] text-ink-muted", dot: "bg-ink-faint" },
  todo: { label: "Todo", cls: "border border-black/[0.05] bg-black/[0.03] text-ink-soft", dot: "bg-ink-faint" },
  in_progress: { label: "进行中", cls: "border border-sky-600/15 bg-sky-50 text-sky-700", dot: "bg-sky-500" },
  in_review: { label: "待验收", cls: "border border-amber-600/15 bg-amber-50 text-warning", dot: "bg-amber-500" },
  done: { label: "完成", cls: "border border-emerald-600/15 bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  blocked: { label: "阻塞", cls: "border border-red-600/15 bg-red-50 text-danger", dot: "bg-red-500" },
};

export function StatusBadge({ status, label, subtle }: { status: string | null | undefined; label?: string; subtle?: boolean }) {
  const key = status ?? "unknown";
  const info = statusMap[key] ?? { label: key, cls: "border border-black/[0.06] bg-black/[0.04] text-ink-muted", dot: "bg-ink-faint" };
  if (subtle) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
        {label ?? info.label}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none ${info.cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${info.dot}`} />
      {label ?? info.label}
    </span>
  );
}

export function ClientTypeBadge({ type }: { type: string | null | undefined }) {
  if (type === "desktop") return <Badge variant="violet">桌面端</Badge>;
  if (type === "web") return <Badge variant="info">Web</Badge>;
  return <Badge variant="outline">{type ?? "-"}</Badge>;
}
