import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/i18n";

type Info = { label: string; bg: string; text: string; border: string; dot: string };
const positive: Info = { label: "", bg: "var(--positive-bg)", text: "var(--positive)", border: "var(--line)", dot: "var(--status-online)" };
const warning: Info = { label: "", bg: "var(--warning-bg)", text: "var(--warning)", border: "var(--line)", dot: "var(--amber)" };
const danger: Info = { label: "", bg: "var(--danger-bg)", text: "var(--danger)", border: "var(--line)", dot: "var(--danger)" };
const sky: Info = { label: "", bg: "var(--sky-50)", text: "var(--sky)", border: "var(--line)", dot: "var(--sky)" };
const violet: Info = { label: "", bg: "var(--violet-50)", text: "var(--violet)", border: "var(--line)", dot: "var(--violet)" };
const muted: Info = { label: "", bg: "var(--paper)", text: "var(--ink-muted)", border: "var(--line)", dot: "var(--ink-faint)" };

const statusMap: Record<string, Info & { label: string; pulse?: boolean }> = {
  completed: { ...positive, label: "已完成" },
  failed: { ...danger, label: "失败" },
  cancelled: { ...muted, label: "已取消" },
  running: { ...sky, label: "运行中", pulse: true },
  queued: { ...warning, label: "排队中" },
  dispatched: { ...sky, label: "已派发" },
  waiting_local_directory: { ...warning, label: "等待目录" },
  deferred: { ...warning, label: "延迟" },
  online: { ...positive, label: "在线" },
  offline: { ...muted, label: "离线" },
  idle: { ...positive, label: "空闲" },
  working: { ...sky, label: "工作中", pulse: true },
  archived: { ...muted, label: "已归档" },
  owner: { ...violet, label: "Owner" },
  admin: { ...sky, label: "Admin" },
  member: { ...muted, label: "Member" },
  guest: { ...muted, label: "Guest" },
  backlog: { ...muted, label: "Backlog" },
  todo: { ...muted, label: "Todo" },
  in_progress: { ...sky, label: "进行中" },
  in_review: { ...warning, label: "待验收" },
  done: { ...positive, label: "完成" },
  blocked: { ...danger, label: "阻塞" },
};

export function StatusBadge({ status, label, subtle }: { status: string | null | undefined; label?: string; subtle?: boolean }) {
  const { t } = useI18n();
  const key = status ?? "unknown";
  const info = statusMap[key] ?? { ...muted, label: key };
  const resolvedLabel = t(label ?? info.label);
  if (subtle) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
        <span className="h-1.5 w-1.5 rounded-[2px]" style={{ background: info.dot }} />
        {resolvedLabel}
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[10.5px] font-bold leading-none"
      style={{ background: info.bg, color: info.text, borderColor: info.border }}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${info.pulse ? "animate-pulse" : ""}`} style={{ background: info.dot }} />
      {resolvedLabel}
    </span>
  );
}

export function ClientTypeBadge({ type }: { type: string | null | undefined }) {
  const { t } = useI18n();
  if (type === "desktop") return <Badge variant="violet">{t("桌面端")}</Badge>;
  if (type === "web") return <Badge variant="info">Web</Badge>;
  return <Badge variant="outline">{type ?? "-"}</Badge>;
}
