import { Link, useParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Clock3, RefreshCw, Sparkles, Zap } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatCompact, formatDate, formatDuration, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { ChartTooltip } from "@/components/charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AgentDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/agents/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { agent: a, stats, contributions, usage_totals, usage_series, usage_by_model, skills, recent_tasks } = data;
  const contrib = contributions ?? {};

  const tiles = [
    { label: "30 天任务", value: formatNumber(stats.tasks_30d), hint: `成功 ${stats.completed_30d} · 失败 ${stats.failed_30d} · 取消 ${stats.cancelled_30d}`, icon: <Zap className="h-4 w-4" />, tone: "bg-brand-50 text-brand-600" },
    { label: "成功率", value: stats.tasks_30d ? formatPercent(stats.success_rate) : "-", hint: `平均耗时 ${formatDuration(stats.avg_duration_seconds)}`, icon: <Activity className="h-4 w-4" />, tone: "bg-emerald-50 text-emerald-600" },
    { label: "30 天 Token", value: formatTokens(usage_totals.total_tokens), hint: `输入 ${formatTokens(usage_totals.input_tokens)} · 输出 ${formatTokens(usage_totals.output_tokens)}`, icon: <Sparkles className="h-4 w-4" />, tone: "bg-violet-50 text-violet-600" },
    { label: "30 天估算成本", value: formatUSD(usage_totals.cost_usd), hint: usage_totals.unpriced_tokens > 0 ? `含未定价 ${formatTokens(usage_totals.unpriced_tokens)} Token` : "按上报 / 价目估算", icon: <Clock3 className="h-4 w-4" />, tone: "bg-amber-50 text-amber-600" },
  ];

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: "Agent", to: "/agents" }, { label: a.name }]} />

      <div className="relative animate-fade-up overflow-hidden rounded-[32px] border border-black/[0.06] bg-white shadow-soft">
        <div className="relative overflow-hidden bg-gradient-to-br from-sky-100 via-white to-brand-50 px-6 pb-10 pt-7 md:px-8">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full bg-brand-300/25 blur-3xl" />
            <div className="absolute right-16 top-3 h-36 w-36 rounded-full border border-black/[0.05]" />
            <div className="absolute right-32 top-12 h-20 w-20 rounded-full border border-black/[0.05]" />
            <div className="grain absolute inset-0 opacity-40" />
          </div>
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <Avatar name={a.name} size="xl" className="drop-shadow-lg" status={a.archived_at ? "offline" : a.status === "working" ? "working" : "idle"} />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-0.04em]">{a.name}</h1>
                  <StatusBadge status={a.archived_at ? "archived" : a.status} />
                  {a.visibility === "private" && <Badge variant="outline">私有</Badge>}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <Link to={`/workspaces/${a.workspace_id}`} className="rounded-full bg-white/80 px-2.5 py-1 font-semibold text-ink-soft hover:text-brand-600">{a.workspace_name}</Link>
                  <span>Owner {a.owner_name ?? "-"}</span>
                  <span>· 创建于 {formatDate(a.created_at)}</span>
                  <span>· 更新于 {relativeTime(a.updated_at)}</span>
                </div>
                {a.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{a.description}</p>}
              </div>
            </div>
            <Button variant="secondary" size="icon" onClick={reload} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px bg-black/[0.05] lg:grid-cols-4">
          {tiles.map((s) => (
            <div key={s.label} className="bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{s.label}</span>
                <span className={`flex h-7 w-7 items-center justify-center rounded-xl ${s.tone}`}>{s.icon}</span>
              </div>
              <div className="mt-2 truncate font-display text-2xl font-extrabold tracking-[-0.04em]">{s.value}</div>
              <div className="mt-1 truncate text-[11px] text-ink-muted">{s.hint}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="relative col-span-12 overflow-hidden rounded-[28px] border border-black/[0.06] bg-white p-6 shadow-soft lg:col-span-8">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-brand-400/15 blur-[90px]" />
            <div className="absolute -bottom-24 left-12 h-56 w-56 rounded-full bg-mint/20 blur-[90px]" />
          </div>
          <div className="relative z-10 flex items-start justify-between">
            <div>
              <h3 className="font-display text-lg font-bold tracking-[-0.025em] text-ink">近 30 天 Token 趋势</h3>
              <p className="mt-1 text-xs text-ink-muted">该 Agent 每日 Token 用量</p>
            </div>
            <span className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1.5 text-[10px] font-semibold text-brand-700">{formatTokens(usage_totals.total_tokens)}</span>
          </div>
          <div className="relative z-10 mt-4 h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={usage_series} margin={{ left: 0, right: 6, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="agentTok" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5B5BF5" stopOpacity={0.28} />
                    <stop offset="60%" stopColor="#14B8A6" stopOpacity={0.08} />
                    <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" stroke="rgba(17,19,24,0.06)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} minTickGap={28} />
                <YAxis tickFormatter={(v) => formatCompact(v)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} width={46} />
                <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} cursor={{ stroke: "rgba(17,19,24,0.14)", strokeDasharray: "4 4" }} />
                <Area type="monotone" dataKey="total_tokens" name="总 Token" stroke="#5B5BF5" strokeWidth={2.5} fill="url(#agentTok)" activeDot={{ r: 4, fill: "#5B5BF5", stroke: "#fff", strokeWidth: 2 }}  isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <Card className="col-span-12 p-6 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold tracking-[-0.025em]">配置信息</h3>
            <Badge variant="secondary">{a.runtime_mode}</Badge>
          </div>
          <div className="mt-4 space-y-3 text-xs">
            {[
              ["模型", a.model ?? "-", true],
              ["Thinking", a.thinking_level ?? "-"],
              ["绑定 Runtime", `${a.runtime_name ?? "未绑定"}${a.runtime_status ? ` · ${a.runtime_status}` : ""}`],
              ["Provider", a.runtime_provider ?? "-"],
              ["权限模式", a.permission_mode],
              ["最近任务", stats.last_task_at ? relativeTime(stats.last_task_at) : "-"],
            ].map(([k, v, mono]) => (
              <div key={String(k)} className="flex items-center justify-between gap-3">
                <span className="shrink-0 text-ink-muted">{k}</span>
                <span className={`truncate text-right font-semibold text-ink-soft ${mono ? "font-mono text-[11px]" : ""}`}>{v}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-black/[0.025] p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-ink-muted">任务成功率</span>
              <span className="font-bold">{stats.tasks_30d ? formatPercent(stats.success_rate, 1) : "-"}</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
              <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400" style={{ width: `${Math.min(100, (stats.success_rate || 0) * 100)}%` }} />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-black/[0.025] p-2.5">
              <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">负责 Issue</div>
              <div className="mt-1 font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{a.done_issue_count ?? 0}/{a.assigned_issue_count ?? 0}</div>
            </div>
            <div className="rounded-2xl bg-black/[0.025] p-2.5">
              <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">30天评论</div>
              <div className="mt-1 font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(contrib.comments_30d ?? 0)}</div>
            </div>
            <div className="rounded-2xl bg-black/[0.025] p-2.5">
              <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">平台动作</div>
              <div className="mt-1 font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(contrib.actions_30d ?? 0)}</div>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="overflow-hidden">
          <div className="p-6 pb-3">
            <h3 className="font-display text-lg font-bold tracking-[-0.025em]">绑定的 Skill</h3>
            <p className="mt-1 text-xs text-ink-muted">{skills?.length ?? 0} 个</p>
          </div>
          <CardContent className="space-y-2 px-6 pb-6 pt-0">
            {skills?.map((s: any) => (
              <Link key={s.id} to={`/skills/${s.id}`} className="group flex items-center justify-between gap-3 rounded-2xl bg-black/[0.022] px-3.5 py-3 transition hover:bg-brand-50">
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold group-hover:text-brand-700">{s.name}</div>
                  <div className="mt-0.5 truncate text-[11px] text-ink-muted">{s.description || "暂无描述"}</div>
                </div>
                <Badge variant={s.enabled ? "success" : "secondary"}>{s.enabled ? "已启用" : "已禁用"}</Badge>
              </Link>
            ))}
            {!skills?.length && <p className="py-8 text-center text-xs text-ink-muted">未绑定 Skill</p>}
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <div className="p-6 pb-3">
            <h3 className="font-display text-lg font-bold tracking-[-0.025em]">模型用量明细</h3>
            <p className="mt-1 text-xs text-ink-muted">近 30 天</p>
          </div>
          <CardContent className="px-2 pb-2 pt-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>模型</TableHead>
                  <TableHead className="text-right">Token</TableHead>
                  <TableHead className="text-right">成本</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usage_by_model?.map((m: any) => (
                  <TableRow key={`${m.id}-${m.name}`}>
                    <TableCell>
                      <div className="font-mono text-xs font-bold">{m.name}</div>
                      <div className="mt-0.5 text-[10px] text-ink-faint">{m.id}</div>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">{formatTokens(m.total_tokens)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatUSD(m.cost_usd)}</TableCell>
                  </TableRow>
                ))}
                {!usage_by_model?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-ink-muted">暂无用量</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between p-6 pb-3">
          <div>
            <h3 className="font-display text-lg font-bold tracking-[-0.025em]">最近任务</h3>
            <p className="mt-1 text-xs text-ink-muted">最近 25 条</p>
          </div>
          <span className="rounded-full bg-black/[0.04] px-3 py-1.5 text-[11px] font-bold text-ink-soft">{recent_tasks?.length ?? 0} 条</span>
        </div>
        <CardContent className="px-2 pb-2 pt-0">
          <div className="max-h-[560px] overflow-auto scrollbar-thin">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>状态</TableHead>
                <TableHead>触发摘要</TableHead>
                <TableHead>失败原因</TableHead>
                <TableHead className="text-right">耗时</TableHead>
                <TableHead>创建时间</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {recent_tasks?.map((t: any) => (
                <TableRow key={t.id}>
                  <TableCell><StatusBadge status={t.status} /></TableCell>
                  <TableCell className="max-w-[300px] truncate text-xs text-ink-soft">{t.trigger_summary ?? "-"}</TableCell>
                  <TableCell className="max-w-[220px] truncate text-xs text-red-500" title={t.failure_reason ?? ""}>{t.failure_reason ?? "-"}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums text-ink-muted">{formatDuration(t.duration_seconds)}</TableCell>
                  <TableCell className="text-xs text-ink-muted">{relativeTime(t.created_at)}</TableCell>
                </TableRow>
              ))}
              {!recent_tasks?.length && <TableRow><TableCell colSpan={5} className="py-10 text-center text-xs text-ink-muted">暂无任务</TableCell></TableRow>}
            </TableBody>
          </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
