import { Link, useParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatCompact, formatDate, formatDuration, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { ChartTooltip } from "@/components/charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function AgentDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/agents/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { agent: a, stats, usage_totals, usage_series, usage_by_model, skills, recent_tasks } = data;

  return (
    <div>
      <Breadcrumb items={[{ label: "Agent", to: "/agents" }, { label: a.name }]} />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{a.name}</h1>
            <StatusBadge status={a.archived_at ? "archived" : a.status} />
            {a.visibility === "private" && <Badge variant="outline">私有</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            <Link to={`/workspaces/${a.workspace_id}`} className="hover:text-primary hover:underline">{a.workspace_name}</Link>
            {" · "}Owner {a.owner_name ?? "-"} · 创建于 {formatDate(a.created_at)}
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={reload}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      {a.description && <p className="mb-5 rounded-lg border bg-card px-4 py-3 text-sm text-muted-foreground">{a.description}</p>}

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="近 30 天任务" value={formatNumber(stats.tasks_30d)} hint={`成功 ${stats.completed_30d} · 失败 ${stats.failed_30d} · 取消 ${stats.cancelled_30d}`} accent="blue" />
        <StatCard title="成功率" value={stats.tasks_30d ? formatPercent(stats.success_rate) : "-"} hint={`平均耗时 ${formatDuration(stats.avg_duration_seconds)}`} accent="emerald" />
        <StatCard title="近 30 天 Token" value={formatTokens(usage_totals.total_tokens)} hint={`输入 ${formatTokens(usage_totals.input_tokens)} · 输出 ${formatTokens(usage_totals.output_tokens)}`} accent="violet" />
        <StatCard title="近 30 天估算成本" value={formatUSD(usage_totals.cost_usd)} hint={usage_totals.unpriced_tokens > 0 ? `含未定价模型 ${formatTokens(usage_totals.unpriced_tokens)} Token` : "按上报/价目估算"} accent="amber" />
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>近 30 天 Token 趋势</CardTitle></CardHeader>
          <CardContent>
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={usage_series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="agentTok" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} minTickGap={24} />
                  <YAxis tickFormatter={(v) => formatCompact(v)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} width={48} />
                  <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} />
                  <Area type="monotone" dataKey="total_tokens" name="总 Token" stroke="#3b82f6" strokeWidth={2} fill="url(#agentTok)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>配置信息</CardTitle></CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">模型</span><span className="text-right font-mono">{a.model ?? "-"}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">Thinking</span><span>{a.thinking_level ?? "-"}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">Runtime 模式</span><span>{a.runtime_mode}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">绑定 Runtime</span><span className="text-right">{a.runtime_name ?? "未绑定"}{a.runtime_status ? ` · ${a.runtime_status}` : ""}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">权限模式</span><span>{a.permission_mode}</span></div>
            <div className="flex justify-between gap-3"><span className="text-muted-foreground">最近任务</span><span>{stats.last_task_at ? relativeTime(stats.last_task_at) : "-"}</span></div>
          </CardContent>
        </Card>
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>绑定的 Skill</CardTitle></CardHeader>
          <CardContent className="px-2 pb-2">
            <Table>
              <TableHeader><TableRow><TableHead>名称</TableHead><TableHead>描述</TableHead><TableHead className="text-right">启用</TableHead></TableRow></TableHeader>
              <TableBody>
                {skills?.map((s: any) => (
                  <TableRow key={s.id}>
                    <TableCell><Link to={`/skills/${s.id}`} className="font-medium hover:text-primary hover:underline">{s.name}</Link></TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-muted-foreground">{s.description || "-"}</TableCell>
                    <TableCell className="text-right"><Badge variant={s.enabled ? "success" : "secondary"}>{s.enabled ? "已启用" : "已禁用"}</Badge></TableCell>
                  </TableRow>
                ))}
                {!skills?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-muted-foreground">未绑定 Skill</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>模型用量明细（近 30 天）</CardTitle></CardHeader>
          <CardContent className="px-2 pb-2">
            <Table>
              <TableHeader><TableRow><TableHead>模型</TableHead><TableHead className="text-right">Token</TableHead><TableHead className="text-right">成本</TableHead></TableRow></TableHeader>
              <TableBody>
                {usage_by_model?.map((m: any) => (
                  <TableRow key={m.id}>
                    <TableCell><div className="font-mono text-xs">{m.name}</div><div className="text-[11px] text-muted-foreground">{m.id}</div></TableCell>
                    <TableCell className="text-right tabular-nums">{formatTokens(m.total_tokens)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatUSD(m.cost_usd)}</TableCell>
                  </TableRow>
                ))}
                {!usage_by_model?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-muted-foreground">暂无用量</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>最近任务</CardTitle>
          <p className="mt-1 text-xs text-muted-foreground">最近 25 条</p>
        </CardHeader>
        <CardContent className="px-2 pb-2">
          <Table>
            <TableHeader><TableRow><TableHead>状态</TableHead><TableHead>触发摘要</TableHead><TableHead>失败原因</TableHead><TableHead className="text-right">耗时</TableHead><TableHead>创建时间</TableHead></TableRow></TableHeader>
            <TableBody>
              {recent_tasks?.map((t: any) => (
                <TableRow key={t.id}>
                  <TableCell><StatusBadge status={t.status} /></TableCell>
                  <TableCell className="max-w-[280px] truncate text-xs text-muted-foreground">{t.trigger_summary ?? "-"}</TableCell>
                  <TableCell className="max-w-[220px] truncate text-xs text-red-500" title={t.failure_reason ?? ""}>{t.failure_reason ?? "-"}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums text-muted-foreground">{formatDuration(t.duration_seconds)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{relativeTime(t.created_at)}</TableCell>
                </TableRow>
              ))}
              {!recent_tasks?.length && <TableRow><TableCell colSpan={5} className="py-8 text-center text-xs text-muted-foreground">暂无任务</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
