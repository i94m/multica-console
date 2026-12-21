import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Bot, RefreshCw, Search } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";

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
    <div className="space-y-5">
      <PageHeader
        eyebrow="Agents"
        title="Agent"
        description="全部 Agent 的运行状态、Runtime 绑定、技能与近 30 天用量表现。"
        actions={
          <Button variant="secondary" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <Input className="h-9 border-transparent bg-black/[0.035] pl-9 text-xs hover:bg-black/[0.06] focus-visible:bg-white" placeholder="搜索名称 / 描述" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="h-9 w-auto min-w-[128px] border-transparent bg-black/[0.035] text-xs">
            <option value="">全部工作区</option>
            {ws.data?.items?.map((w: any) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
          <Select value={status} onChange={(e) => setStatus(e.target.value)} className="h-9 w-auto border-transparent bg-black/[0.035] text-xs">
            <option value="">全部状态</option>
            <option value="idle">空闲</option>
            <option value="working">工作中</option>
          </Select>
          <Select value={archived} onChange={(e) => setArchived(e.target.value)} className="h-9 w-auto border-transparent bg-black/[0.035] text-xs">
            <option value="0">活跃</option>
            <option value="1">已归档</option>
            <option value="">全部</option>
          </Select>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-ink-muted">
        <span className="rounded-full bg-white/80 px-3 py-1.5 shadow-sm">当前 {items.length} 个</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1.5 text-sky-700"><span className="h-1.5 w-1.5 rounded-full bg-sky-500" /> 工作中 {working}</span>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Runtime 在线 {online}</span>
        <span className="rounded-full bg-brand-50 px-3 py-1.5 text-brand-700">有用量 {withUsage}</span>
      </div>

      {loading && !data ? (
        <LoadingBlock />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : (
        <div className="space-y-3">
          {items.map((a: any, idx: number) => (
            <Link
              key={a.id}
              to={`/agents/${a.id}`}
              className="group block animate-fade-up rounded-[26px] border border-black/[0.06] bg-white p-4 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift md:px-5"
              style={{ animationDelay: `${Math.min(idx, 12) * 30}ms` }}
            >
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex min-w-[220px] flex-1 items-center gap-3">
                  <Avatar name={a.name} size="md" status={a.archived_at ? "offline" : a.status === "working" ? "working" : "idle"} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate font-display text-[15px] font-extrabold tracking-[-0.02em] group-hover:text-brand-600">{a.name}</span>
                      <StatusBadge status={a.archived_at ? "archived" : a.status} />
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-muted">
                      <span className="rounded-full bg-black/[0.04] px-2 py-0.5 font-semibold">{a.workspace_name}</span>
                      <span className="truncate max-w-[220px]">{a.description || "—"}</span>
                    </div>
                  </div>
                </div>

                <div className="hidden w-[168px] shrink-0 lg:block">
                  <div className="text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint">Runtime · 模型</div>
                  <div className="mt-1 truncate text-xs font-semibold text-ink-soft">{a.runtime_name ?? "未绑定"}</div>
                  <div className="mt-1 truncate font-mono text-[10px] text-ink-muted" title={a.model ?? ""}>{a.model ?? "—"}</div>
                </div>

                <div className="grid min-w-[300px] flex-1 grid-cols-4 gap-2 sm:flex-none sm:w-[360px]">
                  <div className="rounded-2xl bg-black/[0.025] px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">30 天任务</div>
                    <div className="mt-1 font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(a.tasks_30d)}</div>
                    <div className="mt-0.5 text-[10px] font-semibold text-emerald-600">
                      {a.completed_30d + a.failed_30d + a.cancelled_30d > 0 ? formatPercent(a.success_rate, 1) : "-"}
                    </div>
                  </div>
                  <div className="rounded-2xl bg-black/[0.025] px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">Token</div>
                    <div className="mt-1 truncate font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{formatTokens(a.tokens_30d)}</div>
                    <div className="mt-0.5 truncate text-[10px] text-ink-faint">{a.assigned_issue_count ?? 0} Issues · {a.skill_count} Skills</div>
                  </div>
                  <div className="rounded-2xl bg-black/[0.025] px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">成本</div>
                    <div className="mt-1 truncate font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{formatUSD(a.cost_usd_30d)}</div>
                    <div className="mt-0.5 text-[10px] text-ink-faint">{a.unpriced_tokens_30d > 0 ? "含未定价" : "已定价"}</div>
                  </div>
                  <div className="flex flex-col justify-between rounded-2xl bg-black/[0.025] px-3 py-2">
                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">最近</div>
                    <div className="mt-1 text-[10px] font-semibold leading-tight text-ink-soft">{a.last_task_at ? relativeTime(a.last_task_at) : "暂无"}</div>
                    <div className="mt-0.5 truncate text-[9px] text-ink-faint">更新 {relativeTime(a.updated_at)}</div>
                  </div>
                </div>

                <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.035] text-ink transition-all duration-300 group-hover:rotate-45 group-hover:bg-brand-500 group-hover:text-white sm:flex">
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </div>
              </div>
            </Link>
          ))}
          {!items.length && (
            <div className="flex flex-col items-center gap-2 rounded-[32px] border border-dashed border-black/10 bg-white/50 py-16 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-sm"><Bot className="h-4 w-4 text-ink-faint" /></div>
              <span className="text-sm text-ink-muted">没有匹配的 Agent</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
