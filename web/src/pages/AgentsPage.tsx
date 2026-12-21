import { useState } from "react";
import { RefreshButton } from "@/components/RefreshButton";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, Search } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";

export default function AgentsPage() {
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const [archived, setArchived] = useState("0");
  const [status, setStatus] = useState("");

  const ws = useFetch<any>("/api/workspaces");
  const query = buildQuery({ search, workspace_id: workspaceId, archived, status });
  const { data, loading, error, reload } = useFetch<any>(`/api/agents${query}`);

  const items = data?.items ?? [];
  const working = items.filter((a: any) => a.status === "working").length;
  const online = items.filter((a: any) => a.runtime_status === "online").length;
  const withUsage = items.filter((a: any) => a.tokens_30d > 0).length;

  return (
    <div>
      <PageHeader
        index="06"
        eyebrow="AGENTS"
        suffix={`${items.length} 个 Agent`}
        title="Agent"
        description="用户 Agent 的运行状态、Runtime 绑定、技能与近 30 天用量表现。"
        actions={
          <RefreshButton loading={loading} error={error} onRefresh={reload} />
        }
      />

      <div className="filterbar">
        <span className="filter-label">
          <span className="tick" />
          筛选
        </span>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <Input className="h-8 pl-8" aria-label="搜索 Agent" placeholder="搜索名称 / 描述" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={workspaceId || SELECT_ALL} onValueChange={(v) => setWorkspaceId(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[128px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder="全部工作区" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SELECT_ALL}>全部工作区</SelectItem>
            {ws.data?.items?.map((w: any) => (
              <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={status || SELECT_ALL} onValueChange={(v) => setStatus(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[108px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder="全部状态" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SELECT_ALL}>全部状态</SelectItem>
            <SelectItem value="idle">空闲</SelectItem>
            <SelectItem value="working">工作中</SelectItem>
          </SelectContent>
        </Select>
        <Select value={archived || SELECT_ALL} onValueChange={(v) => setArchived(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[100px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder="活跃" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="0">活跃</SelectItem>
            <SelectItem value="1">已归档</SelectItem>
            <SelectItem value={SELECT_ALL}>全部</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Ribbon>
        <RibbonCell label="当前 AGENT" tone="cobalt" value={formatNumber(items.length)} sub="按当前筛选条件统计" />
        <RibbonCell label="工作中" tone="teal" value={formatNumber(working)} sub="正在执行任务" />
        <RibbonCell label="RUNTIME 在线" tone="violet" value={formatNumber(online)} sub="绑定节点当前在线" />
        <RibbonCell label="有用量" tone="amber" value={formatNumber(withUsage)} sub="近 30 天产生 Token 用量" />
      </Ribbon>

      {loading && !data ? (
        <LoadingBlock />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : (
        <section className="panel" style={{ marginTop: 20 }}>
          <div className="dir-head">
            <span>Agent</span>
            <span>Runtime · 模型</span>
            <span>30 天任务</span>
            <span>30 天 TOKEN</span>
            <span>成本</span>
            <span>最近</span>
            <span />
          </div>
          {items.map((a: any) => (
            <Link key={a.id} to={`/agents/${a.id}`} className="dir-row">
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
                <div className="k">Runtime · 模型</div>
                <div className="v" style={{ fontFamily: "var(--sans)", fontSize: 11.5, fontWeight: 700 }}>{a.runtime_name ?? "未绑定"}</div>
                <div className="s truncate" style={{ fontFamily: "var(--mono)", maxWidth: 160 }} title={a.model ?? ""}>{a.model ?? "—"}</div>
              </div>
              <div className="dir-metric">
                <div className="k">30 天任务</div>
                <div className="v">{formatNumber(a.tasks_30d)}</div>
                <div className="s" style={{ color: "var(--positive)", fontWeight: 600 }}>
                  {a.completed_30d + a.failed_30d + a.cancelled_30d > 0 ? formatPercent(a.success_rate, 1) : "-"}
                </div>
              </div>
              <div className="dir-metric">
                <div className="k">Token 用量</div>
                <div className="v">{formatTokens(a.tokens_30d)}</div>
                <div className="s">{a.assigned_issue_count ?? 0} Issues · {a.skill_count} Skills</div>
              </div>
              <div className="dir-metric">
                <div className="k">成本</div>
                <div className="v">{formatUSD(a.cost_usd_30d)}</div>
                <div className="s">{a.unpriced_tokens_30d > 0 ? "含未定价" : "已定价"}</div>
              </div>
              <div className="dir-metric">
                <div className="k">最近</div>
                <div className="v" style={{ fontFamily: "var(--sans)", fontSize: 11, fontWeight: 650 }}>{a.last_task_at ? relativeTime(a.last_task_at) : "暂无"}</div>
                <div className="s">更新 {relativeTime(a.updated_at)}</div>
              </div>
              <div className="dir-arrow">
                <ArrowRight />
              </div>
            </Link>
          ))}
          {!items.length && (
            <div className="m-4 rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">没有匹配的 Agent</div>
          )}
        </section>
      )}

      <NoteStrip lead="说明" items={["用量按任务级账本聚合。"]} />
      <PageFoot left="ATLAS / DIRECTORY · AGENT" />
    </div>
  );
}
