import { Badge } from "@/components/ui/badge";

const statusMap: Record<string, { label: string; variant: any }> = {
  completed: { label: "已完成", variant: "success" },
  failed: { label: "失败", variant: "destructive" },
  cancelled: { label: "已取消", variant: "secondary" },
  running: { label: "运行中", variant: "info" },
  queued: { label: "排队中", variant: "warning" },
  dispatched: { label: "已派发", variant: "info" },
  waiting_local_directory: { label: "等待目录", variant: "warning" },
  deferred: { label: "延迟", variant: "warning" },
  online: { label: "在线", variant: "success" },
  offline: { label: "离线", variant: "secondary" },
  idle: { label: "空闲", variant: "success" },
  working: { label: "工作中", variant: "info" },
  archived: { label: "已归档", variant: "secondary" },
  owner: { label: "Owner", variant: "violet" },
  admin: { label: "Admin", variant: "info" },
  member: { label: "Member", variant: "secondary" },
  guest: { label: "Guest", variant: "outline" },
  backlog: { label: "Backlog", variant: "secondary" },
  todo: { label: "Todo", variant: "outline" },
  in_progress: { label: "进行中", variant: "info" },
  in_review: { label: "待验收", variant: "warning" },
  done: { label: "完成", variant: "success" },
  blocked: { label: "阻塞", variant: "destructive" },
  cancelled_issue: { label: "取消", variant: "secondary" },
};

export function StatusBadge({ status, label }: { status: string | null | undefined; label?: string }) {
  const key = status ?? "unknown";
  const info = statusMap[key] ?? { label: key, variant: "outline" };
  return <Badge variant={info.variant}>{label ?? info.label}</Badge>;
}

export function ClientTypeBadge({ type }: { type: string | null | undefined }) {
  if (type === "desktop") return <Badge variant="violet">桌面端</Badge>;
  if (type === "web") return <Badge variant="info">Web</Badge>;
  return <Badge variant="outline">{type ?? "-"}</Badge>;
}
