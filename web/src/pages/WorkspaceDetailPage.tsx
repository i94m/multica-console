import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatCompact, formatDate, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock, SectionTabs } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { ChartTooltip } from "@/components/charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyBlock } from "@/components/ui/misc";

export default function WorkspaceDetailPage() {
  const { id } = useParams();
  const [tab, setTab] = useState("overview");
  const { data, loading, error, reload } = useFetch<any>(`/api/workspaces/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { workspace: w, members, agents, skills, projects, runtimes, issues, usage_totals, usage_series, usage_by_model, usage_by_agent } = data;

  const tabs = [
    { key: "overview", label: "概览" },
    { key: "members", label: "成员", count: members?.length },
    { key: "agents", label: "Agent", count: agents?.length },
    { key: "skills", label: "Skill", count: skills?.length },
    { key: "projects", label: "项目", count: projects?.length },
    { key: "runtimes", label: "Runtime", count: runtimes?.length },
    { key: "issues", label: "Issue", count: issues?.length },
  ];

  return (
    <div>
      <Breadcrumb items={[{ label: "工作区", to: "/workspaces" }, { label: w.name }]} />
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">{w.name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            <span className="font-mono">{w.slug}</span> · 创建于 {formatDate(w.created_at)} · 最近任务 {w.last_task_at ? relativeTime(w.last_task_at) : "-"}
          </p>
        </div>
        <Button variant="outline" size="icon" onClick={reload}><RefreshCw className="h-4 w-4" /></Button>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard title="成员 / Agent" value={`${w.member_count} / ${w.agent_count}`} hint={`${w.skill_count} 个 Skill · ${w.project_count} 个项目`} />
        <StatCard title="Issue" value={formatNumber(w.issue_count)} hint={`${w.runtime_online_count}/${w.runtime_count} Runtime 在线`} />
        <StatCard title="近 30 天 Token" value={formatTokens(usage_totals.total_tokens)} hint={`输入 ${formatTokens(usage_totals.input_tokens)} · 输出 ${formatTokens(usage_totals.output_tokens)}`} />
        <StatCard title="近 30 天估算成本" value={formatUSD(usage_totals.cost_usd)} hint={usage_totals.unpriced_tokens > 0 ? "含未定价模型" : "按上报/价目估算"} />
      </div>

      <SectionTabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>近 30 天 Token 趋势</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={usage_series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                      <defs>
                        <linearGradient id="wsTok" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} minTickGap={24} />
                      <YAxis tickFormatter={(v) => formatCompact(v)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} width={48} />
                      <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} />
                      <Area type="monotone" dataKey="total_tokens" name="总 Token" stroke="#3b82f6" strokeWidth={2} fill="url(#wsTok)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>工作区信息</CardTitle></CardHeader>
              <CardContent className="space-y-2.5 text-xs">
                <div className="flex justify-between"><span className="text-muted-foreground">名称</span><span className="font-medium">{w.name}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Slug</span><span className="font-mono">{w.slug}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Issue 前缀</span><span className="font-mono">{w.issue_prefix || "-"}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">创建时间</span><span>{formatDate(w.created_at)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">更新时间</span><span>{relativeTime(w.updated_at)}</span></div>
                {w.description && <p className="border-t pt-2 leading-relaxed text-muted-foreground">{w.description}</p>}
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>按模型用量（近 30 天）</CardTitle></CardHeader>
              <CardContent className="px-2 pb-2">
                <Table>
                  <TableHeader><TableRow><TableHead>模型</TableHead><TableHead className="text-right">Token</TableHead><TableHead className="text-right">成本</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {usage_by_model?.slice(0, 10).map((m: any) => (
                      <TableRow key={m.id}>
                        <TableCell><span className="font-mono text-xs">{m.name}</span><span className="ml-1.5 text-[11px] text-muted-foreground">{m.id}</span></TableCell>
                        <TableCell className="text-right tabular-nums">{formatTokens(m.total_tokens)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatUSD(m.cost_usd)}</TableCell>
                      </TableRow>
                    ))}
                    {!usage_by_model?.length && <TableRow><TableCell colSpan={3} className="py-6 text-center text-xs text-muted-foreground">暂无数据</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>按 Agent 用量（近 30 天）</CardTitle></CardHeader>
              <CardContent className="px-2 pb-2">
                <Table>
                  <TableHeader><TableRow><TableHead>Agent</TableHead><TableHead className="text-right">Token</TableHead><TableHead className="text-right">成本</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {usage_by_agent?.slice(0, 10).map((a: any) => (
                      <TableRow key={a.id}>
                        <TableCell><Link to={`/agents/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.name}</Link></TableCell>
                        <TableCell className="text-right tabular-nums">{formatTokens(a.total_tokens)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatUSD(a.cost_usd)}</TableCell>
                      </TableRow>
                    ))}
                    {!usage_by_agent?.length && <TableRow><TableCell colSpan={3} className="py-6 text-center text-xs text-muted-foreground">暂无数据</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "members" && (
        <Card><CardContent className="px-2 pb-2">
          <Table>
            <TableHeader><TableRow><TableHead>用户</TableHead><TableHead>邮箱</TableHead><TableHead>角色</TableHead><TableHead>加入时间</TableHead></TableRow></TableHeader>
            <TableBody>
              {members?.map((m: any) => (
                <TableRow key={m.user_id}>
                  <TableCell><Link to={`/users/${m.user_id}`} className="font-medium hover:text-primary hover:underline">{m.name}</Link></TableCell>
                  <TableCell className="text-muted-foreground">{m.email}</TableCell>
                  <TableCell><StatusBadge status={m.role} /></TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(m.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === "agents" && (
        <Card><CardContent className="px-2 pb-2">
          <Table>
            <TableHeader><TableRow><TableHead>名称</TableHead><TableHead>状态</TableHead><TableHead>Runtime</TableHead><TableHead>模型</TableHead><TableHead className="text-right">Skill</TableHead><TableHead>Owner</TableHead><TableHead>更新时间</TableHead></TableRow></TableHeader>
            <TableBody>
              {agents?.map((a: any) => (
                <TableRow key={a.id}>
                  <TableCell>
                    <Link to={`/agents/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.name}</Link>
                    {a.archived_at && <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500">已归档</span>}
                  </TableCell>
                  <TableCell><StatusBadge status={a.archived_at ? "archived" : a.status} /></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{a.runtime_name ?? "-"}{a.runtime_status ? ` · ${a.runtime_status}` : ""}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">{a.model ?? "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{a.skill_count}</TableCell>
                  <TableCell className="text-muted-foreground">{a.owner_name ?? "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{relativeTime(a.updated_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === "skills" && (
        <Card><CardContent className="px-2 pb-2">
          <Table>
            <TableHeader><TableRow><TableHead>名称</TableHead><TableHead>描述</TableHead><TableHead className="text-right">文件</TableHead><TableHead className="text-right">绑定 Agent</TableHead><TableHead>创建者</TableHead><TableHead>更新时间</TableHead></TableRow></TableHeader>
            <TableBody>
              {skills?.map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell><Link to={`/skills/${s.id}`} className="font-medium hover:text-primary hover:underline">{s.name}</Link></TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-muted-foreground">{s.description || "-"}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.file_count}</TableCell>
                  <TableCell className="text-right tabular-nums">{s.agent_count}</TableCell>
                  <TableCell className="text-muted-foreground">{s.creator_name ?? "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{relativeTime(s.updated_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === "projects" && (
        <Card><CardContent className="px-2 pb-2">
          <Table>
            <TableHeader><TableRow><TableHead>项目</TableHead><TableHead>状态</TableHead><TableHead>优先级</TableHead><TableHead>更新时间</TableHead></TableRow></TableHeader>
            <TableBody>
              {projects?.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell><div className="font-medium">{p.title}</div>{p.description && <div className="max-w-md truncate text-[11px] text-muted-foreground">{p.description}</div>}</TableCell>
                  <TableCell><StatusBadge status={p.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{p.priority}</TableCell>
                  <TableCell className="text-muted-foreground">{relativeTime(p.updated_at)}</TableCell>
                </TableRow>
              ))}
              {!projects?.length && <TableRow><TableCell colSpan={4} className="py-8 text-center text-xs text-muted-foreground">暂无项目</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === "runtimes" && (
        <Card><CardContent className="px-2 pb-2">
          <Table>
            <TableHeader><TableRow><TableHead>Runtime</TableHead><TableHead>状态</TableHead><TableHead>Provider</TableHead><TableHead>设备</TableHead><TableHead>Owner</TableHead><TableHead>最后心跳</TableHead></TableRow></TableHeader>
            <TableBody>
              {runtimes?.map((r: any) => (
                <TableRow key={r.id}>
                  <TableCell className="font-medium">{r.custom_name || r.name}</TableCell>
                  <TableCell><StatusBadge status={r.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{r.provider} / {r.runtime_mode}</TableCell>
                  <TableCell className="max-w-xs truncate text-xs text-muted-foreground">{r.device_info || "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{r.owner_name ?? "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{relativeTime(r.last_seen_at)}</TableCell>
                </TableRow>
              ))}
              {!runtimes?.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-xs text-muted-foreground">暂无 Runtime</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}

      {tab === "issues" && (
        <Card><CardContent className="px-2 pb-2">
          <Table>
            <TableHeader><TableRow><TableHead>编号</TableHead><TableHead>标题</TableHead><TableHead>状态</TableHead><TableHead>优先级</TableHead><TableHead>项目</TableHead><TableHead>更新时间</TableHead></TableRow></TableHeader>
            <TableBody>
              {issues?.map((i: any) => (
                <TableRow key={i.id}>
                  <TableCell className="font-mono text-xs text-muted-foreground">#{i.number}</TableCell>
                  <TableCell className="max-w-md truncate font-medium">{i.title}</TableCell>
                  <TableCell><StatusBadge status={i.status} /></TableCell>
                  <TableCell className="text-muted-foreground">{i.priority}</TableCell>
                  <TableCell className="text-muted-foreground">{i.project_name ?? "-"}</TableCell>
                  <TableCell className="text-muted-foreground">{relativeTime(i.updated_at)}</TableCell>
                </TableRow>
              ))}
              {!issues?.length && <TableRow><TableCell colSpan={6} className="py-8 text-center text-xs text-muted-foreground">暂无 Issue</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent></Card>
      )}
    </div>
  );
}
