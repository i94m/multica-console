import { useState } from "react";
import { RefreshButton } from "@/components/RefreshButton";
import { useNavigate } from "react-router-dom";
import { ArrowRight, RefreshCw, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useFetch } from "@/lib/useFetch";
import { apiDelete, buildQuery } from "@/lib/api";
import { formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { SortableHeader } from "@/components/SortableHeader";
import { useSort, useSorted } from "@/lib/sort";
import { canDeleteAgent, useAuth } from "@/auth";
import { useI18n } from "@/i18n";

const AGENT_SORT_GETTERS = {
  name: (a: any) => a.name,
  runtime: (a: any) => a.runtime_name || a.model,
  tasks_30d: (a: any) => Number(a.tasks_30d ?? 0),
  tokens_30d: (a: any) => Number(a.tokens_30d ?? 0),
  cost_usd_30d: (a: any) => Number(a.cost_usd_30d ?? 0),
  last_task_at: (a: any) => a.last_task_at ?? null,
};

export default function AgentsPage() {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { user } = useAuth();
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [archived, setArchived] = useState("0");
  const [status, setStatus] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { sort, toggleSort } = useSort("last_task_at", "desc");

  const ws = useFetch<any>("/api/workspaces");
  const query = buildQuery({ search, workspace_id: workspaceId, archived, status });
  const { data, loading, error, reload } = useFetch<any>(`/api/agents${query}`);

  const canDelete = canDeleteAgent(user);
  const items = data?.items ?? [];
  const sortedItems = useSorted(items, sort, AGENT_SORT_GETTERS);
  const working = items.filter((a: any) => a.status === "working").length;
  const online = items.filter((a: any) => a.runtime_status === "online").length;
  const withUsage = items.filter((a: any) => a.tokens_30d > 0).length;

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiDelete(`/api/agents/${deleteTarget.id}`);
      toast.success(t("已删除已归档 Agent「{name}」", { name: deleteTarget.name }));
      setDeleteTarget(null);
      reload();
    } catch (err: any) {
      toast.error(err?.message ?? t("删除 Agent 失败"));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <PageHeader
        index="06"
        eyebrow="AGENTS"
        suffix={t("{count} 个 Agent", { count: formatNumber(items.length) })}
        title={t("Agent")}
        description={t("用户 Agent 的运行状态、Runtime 绑定、技能与近 30 天用量表现。")}
        actions={
          <RefreshButton loading={loading} error={error} onRefresh={reload} />
        }
      />

      <div className="filterbar">
        <span className="filter-label">
          <span className="tick" />
          {t("筛选")}
        </span>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <Input className="h-8 pl-8" aria-label={t("搜索 Agent")} placeholder={t("搜索名称 / 描述")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={workspaceId || SELECT_ALL} onValueChange={(v) => setWorkspaceId(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[128px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder={t("全部工作区")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SELECT_ALL}>{t("全部工作区")}</SelectItem>
            {ws.data?.items?.map((w: any) => (
              <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status || SELECT_ALL} onValueChange={(v) => setStatus(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[108px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder={t("全部状态")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SELECT_ALL}>{t("全部状态")}</SelectItem>
            <SelectItem value="idle">{t("空闲")}</SelectItem>
            <SelectItem value="working">{t("工作中")}</SelectItem>
          </SelectContent>
        </Select>
        <Select value={archived || SELECT_ALL} onValueChange={(v) => setArchived(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[100px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder={t("活跃")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">{t("活跃")}</SelectItem>
            <SelectItem value="1">{t("已归档")}</SelectItem>
            <SelectItem value={SELECT_ALL}>{t("全部")}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Ribbon>
        <RibbonCell label={t("当前 AGENT")} tone="cobalt" value={formatNumber(items.length)} sub={t("按当前筛选条件统计")} />
        <RibbonCell label={t("工作中")} tone="teal" value={formatNumber(working)} sub={t("正在执行任务")} />
        <RibbonCell label={t("RUNTIME 在线")} tone="violet" value={formatNumber(online)} sub={t("绑定节点当前在线")} />
        <RibbonCell label={t("有用量")} tone="amber" value={formatNumber(withUsage)} sub={t("近 30 天产生 Token 用量")} />
      </Ribbon>

      {loading && !data ? (
        <LoadingBlock />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : (
        <section className="panel agents-panel" style={{ marginTop: 20 }}>
          <div className="dir-head">
            <SortableHeader label={t("Agent")} sortKey="name" sort={sort} onToggle={toggleSort} defaultDir="asc" />
            <SortableHeader label={t("Runtime · 模型")} sortKey="runtime" sort={sort} onToggle={toggleSort} defaultDir="asc" />
            <SortableHeader label={t("30 天任务")} sortKey="tasks_30d" sort={sort} onToggle={toggleSort} defaultDir="desc" />
            <SortableHeader label={t("30 天 TOKEN")} sortKey="tokens_30d" sort={sort} onToggle={toggleSort} defaultDir="desc" />
            <SortableHeader label={t("成本")} sortKey="cost_usd_30d" sort={sort} onToggle={toggleSort} defaultDir="desc" />
            <SortableHeader label={t("最近")} sortKey="last_task_at" sort={sort} onToggle={toggleSort} defaultDir="desc" />
            <span />
          </div>
          {sortedItems.map((a: any) => (
            <div
              key={a.id}
              className="dir-row"
              style={{ cursor: "pointer" }}
              onClick={() => navigate(`/agents/${a.id}`)}
            >
              <div className="dir-id">
                <Avatar name={a.name} size="lg" status={a.archived_at ? "offline" : a.status === "working" ? "working" : "idle"} />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div className="flex min-w-0 items-center gap-2">
                    <div className="dir-name min-w-0 flex-1 truncate" title={a.name}>{a.name}</div>
                    <span className="shrink-0">
                    <StatusBadge status={a.archived_at ? "archived" : a.status} />
                    </span>
                  </div>
                  <div className="dir-meta">
                    <span className="pill-tag">{a.workspace_name}</span>
                    <span className="truncate" style={{ maxWidth: 220 }}>{a.description || "—"}</span>
                  </div>
                </div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("Runtime · 模型")}</div>
                <div className="v" style={{ fontFamily: "var(--sans)", fontSize: 11.5, fontWeight: 700 }}>{a.runtime_name ?? t("未绑定")}</div>
                <div className="s truncate" style={{ fontFamily: "var(--mono)", maxWidth: 160 }} title={a.model ?? ""}>{a.model ?? "—"}</div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("30 天任务")}</div>
                <div className="v">{formatNumber(a.tasks_30d)}</div>
                <div className="s" style={{ color: "var(--positive)", fontWeight: 600 }}>
                  {a.completed_30d + a.failed_30d + a.cancelled_30d > 0 ? formatPercent(a.success_rate, 1) : "-"}
                </div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("Token 用量")}</div>
                <div className="v">{formatTokens(a.tokens_30d)}</div>
                <div className="s">{t("{issues} Issues · {skills} Skills", { issues: a.assigned_issue_count ?? 0, skills: a.skill_count })}</div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("成本")}</div>
                <div className="v">{formatUSD(a.cost_usd_30d)}</div>
                <div className="s">{a.unpriced_tokens_30d > 0 ? t("含未定价") : t("已定价")}</div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("最近")}</div>
                <div className="v" style={{ fontFamily: "var(--sans)", fontSize: 11, fontWeight: 650 }}>{a.last_task_at ? relativeTime(a.last_task_at) : t("暂无")}</div>
                <div className="s">{t("更新 {time}", { time: relativeTime(a.updated_at) })}</div>
              </div>
              <div className="flex items-center justify-end gap-1">
                {a.archived_at && canDelete && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    aria-label={t("删除已归档 Agent {name}", { name: a.name })}
                    title={t("删除已归档 Agent")}
                    className="h-7 gap-1 px-2 text-[11px] font-semibold text-danger hover:bg-danger-50 hover:text-danger"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeleteTarget(a);
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> {t("删除")}
                  </Button>
                )}
                <button
                  type="button"
                  className="dir-arrow"
                  aria-label={t("查看 {name}", { name: a.name })}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/agents/${a.id}`);
                  }}
                >
                  <ArrowRight />
                </button>
              </div>
            </div>
          ))}
          {!sortedItems.length && (
            <div className="m-4 rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">{t("没有匹配的 Agent")}</div>
          )}
        </section>
      )}

      <NoteStrip lead={t("说明")} items={[t("用量按任务级账本聚合。"), t("仅已归档的 Agent 支持删除，删除前需二次确认，且需要「删除已归档 Agent」操作权限。")]} />
      <PageFoot left="ATLAS / DIRECTORY · AGENT" />

      <AlertDialog open={!!deleteTarget} onOpenChange={(v) => !v && !deleting && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("确认删除已归档 Agent「{name}」？", { name: deleteTarget?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("删除后该 Agent 会从 Multica 数据库永久移除，其绑定的 Skill、会话、任务队列等关联数据会一并级联删除，且无法恢复。")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>{t("取消")}</AlertDialogCancel>
            <AlertDialogAction
              className={buttonVariants({ variant: "destructive" })}
              disabled={deleting}
              onClick={(e) => {
                e.preventDefault();
                void confirmDelete();
              }}
            >
              {deleting ? t("删除中...") : t("确认删除")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
