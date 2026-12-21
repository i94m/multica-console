import { Badge } from "@/components/ui/badge";

type Info = { label: string; bg: string; text: string; border: string; dot: string };
const positive: Info = { label: "", bg: "#EAF7F0", text: "#0B7A53", border: "rgba(11,122,83,0.16)", dot: "#0FA968" };
const warning: Info = { label: "", bg: "#FCF3E4", text: "#9A5B0B", border: "rgba(154,91,11,0.14)", dot: "#C67A06" };
const danger: Info = { label: "", bg: "#FDEDEA", text: "#B42318", border: "rgba(180,35,24,0.14)", dot: "#B42318" };
const sky: Info = { label: "", bg: "#EAF4FD", text: "#2C8FE0", border: "rgba(44,143,224,0.16)", dot: "#2C8FE0" };
const violet: Info = { label: "", bg: "#F0EDFF", text: "#6E5AE8", border: "rgba(110,90,232,0.14)", dot: "#6E5AE8" };
const muted: Info = { label: "", bg: "#FAFAF7", text: "#61646E", border: "rgba(18,19,24,0.10)", dot: "#8D9099" };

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
  const key = status ?? "unknown";
  const info = statusMap[key] ?? { ...muted, label: key };
  if (subtle) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
        <span className="h-1.5 w-1.5 rounded-[2px]" style={{ background: info.dot }} />
        {label ?? info.label}
      </span>
    );
  }
  return (
    <span
      className="inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 text-[10.5px] font-bold leading-none"
      style={{ background: info.bg, color: info.text, borderColor: info.border }}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${info.pulse ? "animate-pulse" : ""}`} style={{ background: info.dot }} />
      {label ?? info.label}
    </span>
  );
}

export function ClientTypeBadge({ type }: { type: string | null | undefined }) {
  if (type === "desktop") return <Badge variant="violet">桌面端</Badge>;
  if (type === "web") return <Badge variant="info">Web</Badge>;
  return <Badge variant="outline">{type ?? "-"}</Badge>;
}
