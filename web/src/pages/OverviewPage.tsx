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
  Bot,
  CheckCircle2,
  CircleDollarSign,
  Clock3,
  Database,
  FolderKanban,
  RefreshCw,
  Server,
  Sparkles,
  Users,
  Zap,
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { CHART_COLORS, ChartTooltip } from "@/components/charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function OverviewPage() {
  const [days, setDays] = useState(30);
  const { data, loading, error, reload } = useFetch<any>(`/api/overview?days=${days}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;

  const { counts, tasks, usage_totals, trend, model_share, top_agents, failures, runtime_status, rollup, system, active_users } = data;
  const successTasks = tasks?.completed ?? 0;
  const totalTaskDone = (tasks?.completed ?? 0) + (tasks?.failed ?? 0) + (tasks?.cancelled ?? 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="数据概览"
        description="Multica 实例的整体运行情况、任务与 Token 用量"
        actions={
          <div className="flex items-center gap-2">
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-28">
              <option value={7}>近 7 天</option>
              <option value={14}>近 14 天</option>
              <option value={30}>近 30 天</option>
              <option value={90}>近 90 天</option>
              <option value={180}>近 180 天</option>
            </Select>
            <Button variant="outline" size="icon" onClick={reload} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title="用户"
          value={formatNumber(counts.users)}
          hint={`近 7 日活跃 ${active_users?.["7d"] ?? 0} · 近 30 日活跃 ${active_users?.["30d"] ?? 0}`}
          icon={<Users className="h-4 w-4" />}
          accent="blue"
        />
        <StatCard
          title="工作区"
          value={formatNumber(counts.workspaces)}
          hint={`${counts.projects} 个项目 · ${formatNumber(counts.issues)} 个 Issue`}
          icon={<FolderKanban className="h-4 w-4" />}
          accent="violet"
        />
        <StatCard
          title="Agent"
          value={formatNumber(counts.agents)}
          hint={`${counts.archived_agents} 个已归档 · ${counts.skills} 个 Skill`}
          icon={<Bot className="h-4 w-4" />}
          accent="emerald"
        />
        <StatCard
          title="Runtime 在线"
          value={`${counts.runtimes_online} / ${counts.runtimes_total}`}
          hint={`在线率 ${counts.runtimes_total ? formatPercent(counts.runtimes_online / counts.runtimes_total, 0) : "-"}`}
          icon={<Server className="h-4 w-4" />}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          title={`${days} 天任务数`}
          value={formatNumber(tasks.total)}
          hint={`成功 ${formatNumber(tasks.completed)} · 失败 ${formatNumber(tasks.failed)} · 取消 ${formatNumber(tasks.cancelled)}`}
          icon={<Zap className="h-4 w-4" />}
          accent="blue"
        />
        <StatCard
          title="任务成功率"
          value={totalTaskDone ? formatPercent(successTasks / totalTaskDone, 1) : "-"}
          hint={`进行中 ${formatNumber(tasks.active)} · 近 7 天 ${formatNumber(data.tasks_7d?.total ?? 0)} 个任务`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          accent="emerald"
        />
        <StatCard
          title={`${days} 天 Token 用量`}
          value={formatTokens(usage_totals.total_tokens)}
          hint={`输入 ${formatTokens(usage_totals.input_tokens)} · 输出 ${formatTokens(usage_totals.output_tokens)}`}
          icon={<Activity className="h-4 w-4" />}
          accent="violet"
        />
        <StatCard
          title={`${days} 天估算成本`}
          value={formatUSD(usage_totals.cost_usd)}
          hint={
            usage_totals.unpriced_tokens > 0
              ? `含未定价模型 Token ${formatTokens(usage_totals.unpriced_tokens)}（按公开价目估算）`
              : "按 Provider 上报 / 公开价目估算"
          }
          icon={<CircleDollarSign className="h-4 w-4" />}
          accent="amber"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Token 用量趋势</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">按天汇总全部工作区与模型</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#3b82f6]" />输入</span>
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#8b5cf6]" />输出</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="inTok" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="outTok" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tickFormatter={(v) => formatCompact(v)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} />
                  <Area type="monotone" dataKey="input_tokens" name="输入 Token" stroke="#3b82f6" strokeWidth={2} fill="url(#inTok)" />
                  <Area type="monotone" dataKey="output_tokens" name="输出 Token" stroke="#8b5cf6" strokeWidth={2} fill="url(#outTok)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>模型用量分布</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">按 Token 总量排序（Top 8）</p>
          </CardHeader>
          <CardContent>
            {model_share?.length ? (
              <>
                <div className="h-40">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={model_share.slice(0, 8)}
                        dataKey="total_tokens"
                        nameKey="model"
                        innerRadius={42}
                        outerRadius={66}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {model_share.slice(0, 8).map((_: any, i: number) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="mt-2 space-y-1.5">
                  {model_share.slice(0, 8).map((m: any, i: number) => (
                    <div key={`${m.id}-${m.name}`} className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <i className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="truncate text-foreground/85" title={`${m.id} / ${m.name}`}>{m.name}</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{formatTokens(m.total_tokens)}</span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <p className="py-10 text-center text-xs text-muted-foreground">暂无用量数据</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>任务趋势</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">按创建日期统计成功、失败与取消任务</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#10b981]" />成功</span>
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#ef4444]" />失败</span>
              <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-full bg-[#94a3b8]" />取消</span>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trend} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} width={32} />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar dataKey="tasks_completed" name="成功" stackId="a" fill="#10b981" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="tasks_failed" name="失败" stackId="a" fill="#ef4444" />
                  <Bar dataKey="tasks_cancelled" name="取消" stackId="a" fill="#94a3b8" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>系统状态</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">数据源与运行组件</p>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Multica 版本</span>
              <span className="font-medium">{system?.version ?? "-"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">数据库大小</span>
              <span className="font-medium">{formatBytes(system?.db_size_bytes)}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">用量汇总延迟</span>
              <span className="font-medium">
                {rollup?.watermark_at ? `${relativeTime(rollup.watermark_at)}` : "-"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">上次汇总完成</span>
              <span className="font-medium">{rollup?.last_run_finished_at ? relativeTime(rollup.last_run_finished_at) : "-"}</span>
            </div>
            {rollup?.last_error && (
              <div className="rounded-md border border-red-200 bg-red-50 p-2 text-[11px] text-red-600">
                汇总任务报错：{rollup.last_error}
              </div>
            )}
            <div className="border-t pt-3">
              <div className="mb-2 text-muted-foreground">Runtime 状态</div>
              <div className="flex flex-wrap gap-1.5">
                {runtime_status?.length ? (
                  runtime_status.map((r: any) => (
                    <StatusBadge key={r.status} status={r.status} label={`${r.status === "online" ? "在线" : r.status === "offline" ? "离线" : r.status} ${r.count}`} />
                  ))
                ) : (
                  <span className="text-muted-foreground">暂无 Runtime</span>
                )}
              </div>
            </div>
            <div className="border-t pt-3">
              <div className="mb-2 flex items-center gap-1.5 text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" />数据生成时间 {relativeTime(data.generated_at)}
              </div>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <Database className="h-3.5 w-3.5" />只读视图模式，不影响 Multica 主站运行
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>活跃 Agent 排行</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">近 {days} 天 Token 用量最高的 Agent</p>
            </div>
            <Link to="/agents" className="text-xs text-primary hover:underline">查看全部</Link>
          </CardHeader>
          <CardContent className="px-2 pb-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agent</TableHead>
                  <TableHead>工作区</TableHead>
                  <TableHead className="text-right">任务</TableHead>
                  <TableHead className="text-right">成功率</TableHead>
                  <TableHead className="text-right">Token</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {top_agents?.map((a: any) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <Link to={`/agents/${a.id}`} className="font-medium hover:text-primary hover:underline">
                        {a.name}
                      </Link>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{a.workspace_name}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatNumber(a.tasks)}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {a.completed + a.failed + a.cancelled > 0 ? formatPercent(a.success_rate) : "-"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatTokens(a.tokens)}</TableCell>
                  </TableRow>
                ))}
                {!top_agents?.length && (
                  <TableRow>
                    <TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">暂无数据</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>失败原因分布</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">近 {days} 天失败任务</p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {failures?.length ? (
              failures.map((f: any) => (
                <div key={f.reason} className="flex items-center justify-between gap-3 text-xs">
                  <span className="truncate text-foreground/85" title={f.reason}>{f.reason}</span>
                  <span className="shrink-0 rounded-full bg-red-50 px-2 py-0.5 font-medium tabular-nums text-red-600">{f.count}</span>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-xs text-muted-foreground">近 {days} 天没有失败任务</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card px-4 py-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5"><Sparkles className="h-3.5 w-3.5" />工作区 {counts.workspaces} 个</span>
        <span className="flex items-center gap-1.5"><Bot className="h-3.5 w-3.5" />活跃 Agent {counts.agents} 个</span>
        <span className="flex items-center gap-1.5"><Server className="h-3.5 w-3.5" />Runtime {counts.runtimes_online}/{counts.runtimes_total} 在线</span>
        <span className="ml-auto">所有数据均为只读展示</span>
      </div>
    </div>
  );
}
