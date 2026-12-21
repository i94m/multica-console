import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Activity,
  ArrowUpRight,
  Bot,
  CircleDollarSign,
  Clock3,
  Database,
  FolderKanban,
  RefreshCw,
  Server,
  Sparkles,
  Users,
  Zap,
  MessageSquare,
  FileText,
  MessagesSquare,
  Paperclip,
  Trophy,
} from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import {
  formatBytes,
  formatCompact,
  formatNumber,
  formatPercent,
  formatTokens,
  formatUSD,
  relativeTime,
} from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { CHART_COLORS, ChartTooltip } from "@/components/charts";

function MetricTile({
  label,
  value,
  hint,
  icon,
  iconCls,
  children,
}: {
  label: string;
  value: string;
  hint?: React.ReactNode;
  icon: React.ReactNode;
  iconCls: string;
  children?: React.ReactNode;
}) {
  return (
    <Card className="group relative overflow-hidden p-5 hover:shadow-lift">
      <div className="flex items-start justify-between">
        <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">{label}</div>
        <div className={`flex h-9 w-9 items-center justify-center rounded-2xl ${iconCls}`}>{icon}</div>
      </div>
      <div className="mt-3 font-display text-[28px] font-extrabold leading-none tracking-[-0.04em] text-ink">
        {value}
      </div>
      {hint && <div className="mt-2 text-[11px] leading-relaxed text-ink-muted">{hint}</div>}
      {children}
    </Card>
  );
}

export default function OverviewPage() {
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useFetch<any>(`/api/overview?days=${days}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;

  const { counts, tasks, usage_totals, trend, model_share, top_agents, failures, runtime_status, rollup, system, active_users } = data;
  const issueSummary = data.issue_summary ?? {};
  const collab = data.collab ?? {};
  const categoryMeta: Record<string, { label: string; dot: string }> = {
    done: { label: "已完成", dot: "bg-emerald-500" },
    started: { label: "进行中", dot: "bg-sky-500" },
    unstarted: { label: "待开始", dot: "bg-amber-400" },
    closed: { label: "已关闭", dot: "bg-slate-400" },
  };
  const totalTaskDone = (tasks?.completed ?? 0) + (tasks?.failed ?? 0) + (tasks?.cancelled ?? 0);
  const successRate = totalTaskDone ? tasks.completed / totalTaskDone : 0;
  const runtimePct = counts.runtimes_total ? counts.runtimes_online / counts.runtimes_total : 0;
  const circumference = 2 * Math.PI * 42;
  const maxAgentTokens = Math.max(1, ...(top_agents ?? []).map((a: any) => a.tokens ?? 0));
  const totalModelTokens = (model_share ?? []).reduce((acc: number, m: any) => acc + (m.total_tokens ?? 0), 0) || 1;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Overview · 近 ${days} 天`}
        title="数据概览"
        description="Multica 实例的 Token 流动、任务执行与运行节点，一屏掌握。"
        actions={
          <>
            <Link
              to="/rankings"
              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-ink px-4 text-xs font-semibold text-white shadow-[0_8px_20px_-10px_rgba(17,19,24,0.65)] transition hover:bg-ink-soft"
            >
              <Trophy className="h-3.5 w-3.5 text-acid" /> 查看排行榜
            </Link>
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-32">
              <option value={7}>近 7 天</option>
              <option value={14}>近 14 天</option>
              <option value={30}>近 30 天</option>
              <option value={90}>近 90 天</option>
              <option value={180}>近 180 天</option>
            </Select>
            <Button variant="secondary" size="icon" onClick={reload} title="刷新" className="h-10 w-10">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </>
        }
      />

      {/* Hero bento */}
      <div className="grid grid-cols-12 gap-4">
        <div className="relative col-span-12 overflow-hidden rounded-[32px] border border-[rgba(91,91,245,0.14)] bg-gradient-to-br from-brand-50 via-white to-emerald-50/70 p-6 shadow-[0_24px_56px_-30px_rgba(91,91,245,0.35)] md:p-8 lg:col-span-8">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-24 -top-32 h-96 w-96 rounded-full bg-brand-400/20 blur-[100px]" />
            <div className="absolute -bottom-40 left-1/4 h-80 w-80 rounded-full bg-mint/25 blur-[100px]" />
            <div className="absolute right-12 top-8 h-36 w-36 rounded-full border border-brand-500/12" />
            <div className="grain absolute inset-0 opacity-30" />
          </div>
          <div className="relative z-10 flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-black/[0.06] bg-white/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-soft backdrop-blur">
                <span className="h-1.5 w-1.5 rounded-full bg-acid" /> Token 流量
              </div>
              <div className="mt-5 flex flex-wrap items-end gap-3">
                <span className="font-display text-[46px] font-extrabold leading-none tracking-[-0.045em] text-ink md:text-[58px]">
                  {formatTokens(usage_totals.total_tokens)}
                </span>
                <span className="mb-1.5 text-xs font-medium text-ink-muted">
                  输入 {formatTokens(usage_totals.input_tokens)} · 输出 {formatTokens(usage_totals.output_tokens)}
                </span>
              </div>
              <div className="mt-2 text-xs text-ink-muted">
                缓存读取 {formatTokens(usage_totals.cache_read_tokens)} · 覆盖 {model_share?.length ?? 0} 个模型 / {counts.workspaces} 个工作区
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-3 py-1.5 text-[11px] font-semibold text-brand-700">
                <Zap className="h-3.5 w-3.5 text-brand-600" /> {formatNumber(usage_totals.tasks)} 次执行
              </span>
            </div>
          </div>

          <div className="relative z-10 mt-5 h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ left: 0, right: 6, top: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="heroArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#5B5BF5" stopOpacity={0.28} />
                    <stop offset="60%" stopColor="#14B8A6" stopOpacity={0.08} />
                    <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="heroLine" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#5B5BF5" />
                    <stop offset="62%" stopColor="#4F8FF7" />
                    <stop offset="100%" stopColor="#14B8A6" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 6" stroke="rgba(17,19,24,0.06)" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(v) => v.slice(5)}
                  tick={{ fontSize: 10, fill: "#8F919D" }}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={28}
                />
                <YAxis
                  tickFormatter={(v) => formatCompact(v)}
                  tick={{ fontSize: 10, fill: "#8F919D" }}
                  axisLine={false}
                  tickLine={false}
                  width={46}
                />
                <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} cursor={{ stroke: "rgba(17,19,24,0.14)", strokeDasharray: "4 4" }} />
                <Area
                  type="monotone"
                  dataKey="total_tokens"
                  name="总 Token"
                  stroke="url(#heroLine)"
                  strokeWidth={2.5}
                  fill="url(#heroArea)"
                  activeDot={{ r: 4, fill: "#5B5BF5", stroke: "#fff", strokeWidth: 2 }}
                 isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="col-span-12 grid gap-4 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-1 lg:grid-rows-2">
          {/* Runtime gauge */}
          <Card className="relative flex flex-col overflow-hidden p-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">Runtime 在线</div>
                <div className="mt-2 font-display text-3xl font-extrabold tracking-[-0.04em]">
                  {counts.runtimes_online}
                  <span className="text-lg font-bold text-ink-faint"> / {counts.runtimes_total}</span>
                </div>
              </div>
              <div className="relative h-[104px] w-[104px]">
                <svg viewBox="0 0 104 104" className="h-full w-full -rotate-90">
                  <circle cx="52" cy="52" r="42" fill="none" stroke="rgba(17,19,24,0.06)" strokeWidth="10" />
                  <circle
                    cx="52"
                    cy="52"
                    r="42"
                    fill="none"
                    stroke="url(#gaugeGrad)"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - runtimePct)}
                  />
                  <defs>
                    <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1">
                      <stop offset="0%" stopColor="#5b5bf5" />
                      <stop offset="100%" stopColor="#7de3c3" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-display text-xl font-extrabold tracking-[-0.03em]">{formatPercent(runtimePct, 0)}</span>
                  <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-faint">在线率</span>
                </div>
              </div>
            </div>
            <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
              {runtime_status?.map((r: any) => (
                <StatusBadge key={r.status} status={r.status} label={`${r.status === "online" ? "在线" : r.status === "offline" ? "离线" : r.status} ${r.count}`} />
              ))}
            </div>
          </Card>

          {/* Asset overview */}
          <Card className="relative overflow-hidden bg-gradient-to-br from-brand-50 via-white to-white p-6">
            <div className="pointer-events-none absolute -right-8 -top-10 h-36 w-36 rounded-full bg-brand-200/40 blur-2xl" />
            <div className="relative flex items-start justify-between">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">实例资产</div>
              <Sparkles className="h-4 w-4 text-brand-500" />
            </div>
            <div className="relative mt-4 grid grid-cols-2 gap-3">
              {[
                { label: "用户", value: formatNumber(counts.users), icon: <Users className="h-3.5 w-3.5" />, to: "/users" },
                { label: "工作区", value: formatNumber(counts.workspaces), icon: <FolderKanban className="h-3.5 w-3.5" />, to: "/workspaces" },
                { label: "活跃 Agent", value: formatNumber(counts.agents), icon: <Bot className="h-3.5 w-3.5" />, to: "/agents" },
                { label: "Skill", value: formatNumber(counts.skills), icon: <Sparkles className="h-3.5 w-3.5" />, to: "/skills" },
              ].map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="group rounded-2xl border border-black/[0.05] bg-white/80 p-3.5 transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft"
                >
                  <div className="flex items-center justify-between text-ink-faint">
                    <span className="text-[10px] font-bold uppercase tracking-[0.12em]">{item.label}</span>
                    {item.icon}
                  </div>
                  <div className="mt-1.5 font-display text-2xl font-extrabold tracking-[-0.04em]">{item.value}</div>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Metric strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <MetricTile
          label={`${days} 天任务`}
          value={formatNumber(tasks.total)}
          hint={`成功 ${formatNumber(tasks.completed)} · 失败 ${formatNumber(tasks.failed)} · 取消 ${formatNumber(tasks.cancelled)}`}
          icon={<Zap className="h-4 w-4" />}
          iconCls="bg-brand-50 text-brand-600"
        />
        <MetricTile
          label="任务成功率"
          value={totalTaskDone ? formatPercent(successRate, 1) : "-"}
          hint={`进行中 ${formatNumber(tasks.active)} · 近 7 天 ${formatNumber(data.tasks_7d?.total ?? 0)} 个任务`}
          icon={<Activity className="h-4 w-4" />}
          iconCls="bg-emerald-50 text-emerald-600"
        >
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.05]">
            <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all" style={{ width: `${Math.min(100, successRate * 100)}%` }} />
          </div>
        </MetricTile>
        <MetricTile
          label={`${days} 天估算成本`}
          value={formatUSD(usage_totals.cost_usd)}
          hint={
            usage_totals.unpriced_tokens > 0
              ? `含未定价 Token ${formatTokens(usage_totals.unpriced_tokens)}（按公开价目估算）`
              : "按 Provider 上报 / 公开价目估算"
          }
          icon={<CircleDollarSign className="h-4 w-4" />}
          iconCls="bg-amber-50 text-amber-600"
        />
        <MetricTile
          label="活跃用户"
          value={`${active_users?.["7d"] ?? 0}`}
          hint={`近 7 天活跃 · 近 30 天 ${active_users?.["30d"] ?? 0} 人`}
          icon={<Users className="h-4 w-4" />}
          iconCls="bg-violet-50 text-violet-600"
        />
      </div>

      {/* Issue health + collaboration */}
      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-12 overflow-hidden p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">Issue 健康度</div>
              <h3 className="mt-1 font-display text-lg font-bold tracking-[-0.025em]">Issue 完成度</h3>
              <p className="mt-1 text-xs text-ink-muted">全部工作区当前 Issue 状态分布</p>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Activity className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="font-display text-[40px] font-extrabold leading-none tracking-[-0.045em]">
                {issueSummary.total ? formatPercent(issueSummary.done_rate ?? 0, 1) : "-"}
              </span>
              <span className="ml-2 text-xs text-ink-muted">
                {formatNumber(issueSummary.done ?? 0)} / {formatNumber(issueSummary.total ?? 0)} 已完成
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(issueSummary.by_category ?? []).map((c: any) => {
                const meta = categoryMeta[c.category] ?? { label: c.category, dot: "bg-ink-faint" };
                return (
                  <span key={c.category} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.035] px-2.5 py-1 text-[11px] font-semibold text-ink-soft">
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                    {meta.label} {formatNumber(c.count)}
                  </span>
                );
              })}
            </div>
          </div>
          <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-black/[0.05]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400 transition-all"
              style={{ width: `${Math.min(100, (issueSummary.done_rate ?? 0) * 100)}%` }}
            />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-2.5 border-t border-black/[0.05] pt-4 text-xs">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">待推进</div>
              <div className="mt-1 font-display text-lg font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(issueSummary.open ?? 0)}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">总 Issue</div>
              <div className="mt-1 font-display text-lg font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(issueSummary.total ?? 0)}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">工作区</div>
              <div className="mt-1 font-display text-lg font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(counts.workspaces)}</div>
            </div>
          </div>
        </Card>

        <Card className="col-span-12 overflow-hidden bg-gradient-to-br from-white via-white to-brand-50/50 p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">Collaboration</div>
              <h3 className="mt-1 font-display text-lg font-bold tracking-[-0.025em]">协作与内容资产</h3>
              <p className="mt-1 text-xs text-ink-muted">成员与 Agent 的讨论、文档沉淀、对话与附件</p>
            </div>
            <span className="rounded-full bg-white/80 px-3 py-1.5 text-[10px] font-semibold text-ink-muted shadow-sm">
              累计数据
            </span>
          </div>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {
                label: "评论",
                value: formatNumber(collab.comments ?? 0),
                sub: `成员 ${formatNumber(collab.member_comments ?? 0)} · Agent ${formatNumber(collab.agent_comments ?? 0)}`,
                icon: <MessageSquare className="h-4 w-4" />,
                tone: "bg-brand-50 text-brand-600",
              },
              {
                label: "文档",
                value: formatNumber(collab.docs ?? 0),
                sub: "工作区知识库",
                icon: <FileText className="h-4 w-4" />,
                tone: "bg-emerald-50 text-emerald-600",
              },
              {
                label: "对话会话",
                value: formatNumber(collab.chat_sessions ?? 0),
                sub: "Agent 聊天记录",
                icon: <MessagesSquare className="h-4 w-4" />,
                tone: "bg-violet-50 text-violet-600",
              },
              {
                label: "附件",
                value: formatNumber(collab.attachments ?? 0),
                sub: formatBytes(collab.attachment_bytes ?? 0),
                icon: <Paperclip className="h-4 w-4" />,
                tone: "bg-amber-50 text-amber-600",
              },
            ].map((item) => (
              <div key={item.label} className="rounded-2xl border border-black/[0.05] bg-white/85 p-3.5 shadow-[0_1px_2px_rgba(17,19,24,0.02)]">
                <div className={`flex h-7 w-7 items-center justify-center rounded-xl ${item.tone}`}>{item.icon}</div>
                <div className="mt-2.5 font-display text-xl font-extrabold tabular-nums tracking-[-0.035em]">{item.value}</div>
                <div className="mt-0.5 text-[11px] font-semibold text-ink-soft">{item.label}</div>
                <div className="mt-0.5 truncate text-[10px] text-ink-muted" title={item.sub}>{item.sub}</div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-12 overflow-hidden lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3 p-6 pb-2">
            <div>
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">任务趋势</h3>
              <p className="mt-1 text-xs text-ink-muted">按创建日期统计成功、失败与取消任务</p>
            </div>
            <div className="flex items-center gap-3 rounded-full bg-black/[0.03] px-3 py-1.5 text-[10px] font-semibold text-ink-muted">
              <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-emerald-500" />成功</span>
              <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-red-500" />失败</span>
              <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-slate-300" />取消</span>
            </div>
          </div>
          <CardContent className="pt-3">
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }} barCategoryGap="28%">
                  <CartesianGrid strokeDasharray="3 6" stroke="rgba(17,19,24,0.06)" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} minTickGap={26} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} width={30} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(17,19,24,0.03)" }} />
                  <Bar dataKey="tasks_completed" name="成功" stackId="a" fill="#10b981"  isAnimationActive={false} />
                  <Bar dataKey="tasks_failed" name="失败" stackId="a" fill="#ef4444"  isAnimationActive={false} />
                  <Bar dataKey="tasks_cancelled" name="取消" stackId="a" fill="#cbd5e1" radius={[4, 4, 0, 0]}  isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-12 overflow-hidden lg:col-span-5">
          <div className="p-6 pb-2">
            <h3 className="font-display text-lg font-bold tracking-[-0.025em]">模型用量分布</h3>
            <p className="mt-1 text-xs text-ink-muted">按 Token 总量排序（Top 8）</p>
          </div>
          <CardContent className="pt-1">
            {model_share?.length ? (
              <div className="flex flex-col items-center gap-4 sm:flex-row">
                <div className="relative h-[190px] w-[190px] shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={model_share.slice(0, 8)} dataKey="total_tokens" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={3} strokeWidth={0}>
                        {model_share.slice(0, 8).map((_: any, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-display text-lg font-extrabold tracking-[-0.03em]">{formatTokens(totalModelTokens)}</span>
                    <span className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink-faint">总 Token</span>
                  </div>
                </div>
                <div className="w-full min-w-0 flex-1 space-y-2">
                  {model_share.slice(0, 6).map((m: any, i: number) => (
                    <div key={`${m.id}-${m.name}`} className="flex items-center gap-2 text-xs">
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="min-w-0 flex-1 truncate font-medium text-ink-soft" title={`${m.id} / ${m.name}`}>{m.name}</span>
                      <span className="shrink-0 text-[10px] font-semibold tabular-nums text-ink-faint">{formatPercent(m.total_tokens / totalModelTokens, 0)}</span>
                      <span className="w-14 shrink-0 text-right font-semibold tabular-nums">{formatTokens(m.total_tokens)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="py-16 text-center text-xs text-ink-muted">暂无用量数据</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Leaderboard + side cards */}
      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-12 overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between p-6 pb-3">
            <div>
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">活跃 Agent 排行</h3>
              <p className="mt-1 text-xs text-ink-muted">近 {days} 天 Token 用量最高的 Agent</p>
            </div>
            <Link to="/agents" className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-3 py-1.5 text-[11px] font-bold text-ink-soft transition hover:bg-black/[0.07]">
              查看全部 <ArrowUpRight className="h-3 w-3" />
            </Link>
          </div>
          <CardContent className="space-y-1.5 pt-1">
            {top_agents?.map((a: any, idx: number) => (
              <Link
                key={a.id}
                to={`/agents/${a.id}`}
                className="group flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-black/[0.025]"
              >
                <span className="w-5 shrink-0 font-display text-xs font-bold tabular-nums text-ink-faint">
                  {String(idx + 1).padStart(2, "0")}
                </span>
                <Avatar name={a.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-bold tracking-[-0.01em] text-ink group-hover:text-brand-600">{a.name}</span>
                    <span className="hidden shrink-0 rounded-full bg-black/[0.04] px-2 py-0.5 text-[10px] font-semibold text-ink-muted sm:inline">{a.workspace_name}</span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <div className="h-1.5 w-full max-w-[170px] overflow-hidden rounded-full bg-black/[0.05]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand-500 to-skyx"
                        style={{ width: `${Math.max(4, (a.tokens / maxAgentTokens) * 100)}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-semibold tabular-nums text-ink-faint">{formatNumber(a.tasks)} 任务</span>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display text-sm font-bold tabular-nums tracking-[-0.02em]">{formatTokens(a.tokens)}</div>
                  <div className="mt-0.5 text-[10px] font-semibold text-emerald-600">
                    {a.completed + a.failed + a.cancelled > 0 ? `${formatPercent(a.success_rate, 1)} 成功率` : "-"}
                  </div>
                </div>
              </Link>
            ))}
            {!top_agents?.length && <p className="py-10 text-center text-xs text-ink-muted">暂无数据</p>}
          </CardContent>
        </Card>

        <div className="col-span-12 space-y-4 lg:col-span-5">
          <Card className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold tracking-[-0.025em]">失败原因</h3>
                <p className="mt-1 text-xs text-ink-muted">近 {days} 天失败任务分布</p>
              </div>
              <span className="rounded-full bg-red-50 px-3 py-1.5 text-[11px] font-bold text-red-600">{formatNumber(tasks.failed)} 次失败</span>
            </div>
            <div className="mt-4 space-y-3">
              {failures?.length ? (
                failures.slice(0, 5).map((f: any, i: number) => (
                  <div key={f.reason}>
                    <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                      <span className="truncate font-medium text-ink-soft" title={f.reason}>{f.reason}</span>
                      <span className="shrink-0 font-bold tabular-nums text-ink">{f.count}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.04]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${Math.max(6, (f.count / failures[0].count) * 100)}%`,
                          backgroundColor: ["#ff7a59", "#5b5bf5", "#f59e0b", "#57b8ff", "#fb7185"][i % 5],
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-ink-muted">近 {days} 天没有失败任务</p>
              )}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">系统状态</h3>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> 运行正常
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-2xl bg-black/[0.025] p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint"><Database className="h-3 w-3" /> 数据库</div>
                <div className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em]">{formatBytes(system?.db_size_bytes)}</div>
              </div>
              <div className="rounded-2xl bg-black/[0.025] p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint"><Server className="h-3 w-3" /> Multica</div>
                <div className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em]">{system?.version ?? "-"}</div>
              </div>
              <div className="col-span-2 rounded-2xl bg-black/[0.025] p-3">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="flex items-center gap-1.5 text-ink-muted"><Clock3 className="h-3.5 w-3.5" /> 用量汇总延迟</span>
                  <span className="font-bold text-ink">{rollup?.watermark_at ? relativeTime(rollup.watermark_at) : "-"}</span>
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px]">
                  <span className="text-ink-muted">上次汇总完成</span>
                  <span className="font-semibold text-ink-soft">{rollup?.last_run_finished_at ? relativeTime(rollup.last_run_finished_at) : "-"}</span>
                </div>
                {rollup?.last_error && (
                  <div className="mt-2 rounded-xl bg-red-50 px-2.5 py-2 text-[10px] text-red-600">汇总报错：{rollup.last_error}</div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
