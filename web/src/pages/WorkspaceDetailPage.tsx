import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, Bot, Clock3, FileText, FolderKanban, ListTodo, MessageSquare, MessagesSquare, Paperclip, RefreshCw, Sparkles, Users } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatBytes, formatCompact, formatDate, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock, SectionTabs } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { ChartTooltip } from "@/components/charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function WorkspaceDetailPage() {
  const { id } = useParams();
  const [tab, setTab] = useState("overview");
  const { data, loading, error, reload } = useFetch<any>(`/api/workspaces/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { workspace: w, members, agents, skills, projects, runtimes, issues, issue_summary: issueSummary, collab, usage_totals, usage_series, usage_by_model, usage_by_agent } = data;
  const categoryMeta: Record<string, { label: string; dot: string }> = {
    done: { label: "已完成", dot: "bg-emerald-500" },
    started: { label: "进行中", dot: "bg-sky-500" },
    unstarted: { label: "待开始", dot: "bg-amber-400" },
    closed: { label: "已关闭", dot: "bg-slate-400" },
  };

  const tabs = [
    { key: "overview", label: "概览" },
    { key: "members", label: "成员", count: members?.length },
    { key: "agents", label: "Agent", count: agents?.length },
    { key: "skills", label: "Skill", count: skills?.length },
    { key: "projects", label: "项目", count: projects?.length },
    { key: "runtimes", label: "Runtime", count: runtimes?.length },
    { key: "issues", label: "Issue", count: issues?.length },
  ];

  const stats = [
    { label: "成员 / Agent", value: `${w.member_count} / ${w.agent_count}`, hint: `${w.skill_count} 个 Skill · ${w.project_count} 个项目`, icon: <Users className="h-4 w-4" />, tone: "bg-brand-50 text-brand-600" },
    { label: "Issue", value: formatNumber(w.issue_count), hint: `${w.runtime_online_count}/${w.runtime_count} Runtime 在线`, icon: <ListTodo className="h-4 w-4" />, tone: "bg-emerald-50 text-emerald-600" },
    { label: "近 30 天 Token", value: formatTokens(usage_totals.total_tokens), hint: `输入 ${formatTokens(usage_totals.input_tokens)} · 输出 ${formatTokens(usage_totals.output_tokens)}`, icon: <Activity className="h-4 w-4" />, tone: "bg-violet-50 text-violet-600" },
    { label: "近 30 天估算成本", value: formatUSD(usage_totals.cost_usd), hint: usage_totals.unpriced_tokens > 0 ? "含未定价模型" : "按上报 / 价目估算", icon: <Sparkles className="h-4 w-4" />, tone: "bg-amber-50 text-amber-600" },
  ];

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: "工作区", to: "/workspaces" }, { label: w.name }]} />

      {/* Hero */}
      <div className="relative animate-fade-up overflow-hidden rounded-[32px] border border-black/[0.06] bg-white shadow-soft">
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-100 via-white to-lime-100/60 px-6 pb-10 pt-7 md:px-8">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-16 -top-20 h-64 w-64 rounded-full bg-teal-300/30 blur-3xl" />
            <div className="absolute right-16 top-2 h-40 w-40 rounded-full border border-black/[0.05]" />
            <div className="absolute right-28 top-12 h-24 w-24 rounded-full border border-black/[0.05]" />
            <div className="grain absolute inset-0 opacity-40" />
          </div>
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-brand-500 via-brand-400 to-teal-300 font-display text-[28px] font-extrabold text-white shadow-lg">
                {(w.name || "W").slice(0, 1).toUpperCase()}
              </div>
              <div>
                <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-0.04em] md:text-[34px]">{w.name}</h1>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <span className="rounded-full bg-white/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-soft">{w.slug}</span>
                  {w.issue_prefix && <span className="rounded-full bg-white/80 px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-soft">前缀 {w.issue_prefix}</span>}
                  <span>创建于 {formatDate(w.created_at)}</span>
                  <span className="inline-flex items-center gap-1"><Clock3 className="h-3 w-3" /> 最近任务 {w.last_task_at ? relativeTime(w.last_task_at) : "-"}</span>
                </div>
              </div>
            </div>
            <Button variant="secondary" size="icon" onClick={reload} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
          {w.description && <p className="relative mt-4 max-w-3xl text-sm leading-relaxed text-ink-soft">{w.description}</p>}
        </div>
        <div className="grid grid-cols-2 gap-px bg-black/[0.05] lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{s.label}</span>
                <span className={`flex h-7 w-7 items-center justify-center rounded-xl ${s.tone}`}>{s.icon}</span>
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold tracking-[-0.04em]">{s.value}</div>
              <div className="mt-1 text-[11px] text-ink-muted">{s.hint}</div>
            </div>
          ))}
        </div>
      </div>

      <SectionTabs tabs={tabs} active={tab} onChange={setTab} />

      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-12 gap-4">
            <Card className="col-span-12 flex flex-col p-6 lg:col-span-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">Issue 健康度</div>
                  <h3 className="mt-1 font-display text-lg font-bold tracking-[-0.025em]">Issue 完成度</h3>
                  <p className="mt-1 text-xs text-ink-muted">工作区当前 Issue 状态分布（含近 30 天新增 / 完成）</p>
                </div>
                <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
                  <ListTodo className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <span className="font-display text-[36px] font-extrabold leading-none tracking-[-0.045em]">
                    {issueSummary?.total ? formatPercent(issueSummary.done_rate ?? 0, 1) : "-"}
                  </span>
                  <span className="ml-2 text-xs text-ink-muted">
                    {formatNumber(issueSummary?.done ?? 0)} / {formatNumber(issueSummary?.total ?? 0)} 已完成
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(issueSummary?.by_category ?? []).map((c: any) => {
                    const meta = categoryMeta[c.category] ?? { label: c.category, dot: "bg-ink-faint" };
                    return (
                      <span key={c.category} className="inline-flex items-center gap-1.5 rounded-full bg-black/[0.035] px-2.5 py-1 text-[10px] font-semibold text-ink-soft">
                        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
                        {meta.label} {c.count}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-black/[0.05]">
                <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400" style={{ width: `${Math.min(100, (issueSummary?.done_rate ?? 0) * 100)}%` }} />
              </div>
              <div className="mt-auto grid grid-cols-3 gap-2.5 border-t border-black/[0.05] pt-4 text-xs">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">近 30 天新增</div>
                  <div className="mt-1 font-display text-xl font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(issueSummary?.created_30d ?? 0)}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">近 30 天完成</div>
                  <div className="mt-1 font-display text-xl font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(issueSummary?.done_30d ?? 0)}</div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">待推进</div>
                  <div className="mt-1 font-display text-xl font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(issueSummary?.open ?? 0)}</div>
                </div>
              </div>
            </Card>

            <Card className="col-span-12 bg-gradient-to-br from-white via-white to-brand-50/50 p-6 lg:col-span-7">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">Collaboration</div>
                  <h3 className="mt-1 font-display text-lg font-bold tracking-[-0.025em]">协作与内容（近 30 天）</h3>
                  <p className="mt-1 text-xs text-ink-muted">讨论、文档、对话、附件与任务完成情况</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  { label: "评论", value: formatNumber(collab?.comments_30d ?? 0), sub: "成员与 Agent 讨论", icon: <MessageSquare className="h-4 w-4" />, tone: "bg-brand-50 text-brand-600" },
                  { label: "文档", value: formatNumber(collab?.docs_30d ?? 0), sub: "新增知识库文档", icon: <FileText className="h-4 w-4" />, tone: "bg-emerald-50 text-emerald-600" },
                  { label: "对话会话", value: formatNumber(collab?.chat_sessions_30d ?? 0), sub: "新建 Agent 会话", icon: <MessagesSquare className="h-4 w-4" />, tone: "bg-violet-50 text-violet-600" },
                  { label: "附件", value: formatNumber(collab?.attachments_30d ?? 0), sub: formatBytes(collab?.attachment_bytes_30d ?? 0), icon: <Paperclip className="h-4 w-4" />, tone: "bg-amber-50 text-amber-600" },
                  { label: "活跃用户", value: formatNumber(collab?.active_users_30d ?? 0), sub: "发起过任务", icon: <Users className="h-4 w-4" />, tone: "bg-sky-50 text-sky-600" },
                  { label: "任务成功率", value: formatPercent(collab?.success_rate_30d ?? 0, 1), sub: `${formatNumber(collab?.tasks_30d ?? 0)} 次任务`, icon: <Activity className="h-4 w-4" />, tone: "bg-emerald-50 text-emerald-600" },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-black/[0.05] bg-white/85 p-3">
                    <div className={`flex h-7 w-7 items-center justify-center rounded-xl ${item.tone}`}>{item.icon}</div>
                    <div className="mt-2 font-display text-lg font-extrabold tabular-nums tracking-[-0.03em]">{item.value}</div>
                    <div className="text-[10px] font-semibold text-ink-soft">{item.label}</div>
                    <div className="mt-0.5 truncate text-[10px] text-ink-faint">{item.sub}</div>
                  </div>
                ))}
              </div>
            </Card>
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
                  <p className="mt-1 text-xs text-ink-muted">该工作区全部 Agent 与模型</p>
                </div>
                <span className="rounded-full border border-brand-100 bg-brand-50 px-3 py-1.5 text-[10px] font-semibold text-brand-700">
                  {formatTokens(usage_totals.total_tokens)}
                </span>
              </div>
              <div className="relative z-10 mt-4 h-[250px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={usage_series} margin={{ left: 0, right: 6, top: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="wsTok" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#5B5BF5" stopOpacity={0.28} />
                        <stop offset="60%" stopColor="#14B8A6" stopOpacity={0.08} />
                        <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 6" stroke="rgba(17,19,24,0.06)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} minTickGap={28} />
                    <YAxis tickFormatter={(v) => formatCompact(v)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} width={46} />
                    <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} cursor={{ stroke: "rgba(17,19,24,0.14)", strokeDasharray: "4 4" }} />
                    <Area type="monotone" dataKey="total_tokens" name="总 Token" stroke="#5B5BF5" strokeWidth={2.5} fill="url(#wsTok)" activeDot={{ r: 4, fill: "#5B5BF5", stroke: "#fff", strokeWidth: 2 }}  isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <Card className="col-span-12 p-6 lg:col-span-4">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold tracking-[-0.025em]">工作区信息</h3>
                <FolderKanban className="h-4 w-4 text-ink-faint" />
              </div>
              <div className="mt-4 space-y-3 text-xs">
                {[
                  ["名称", w.name],
                  ["Slug", w.slug],
                  ["Issue 前缀", w.issue_prefix || "-"],
                  ["创建时间", formatDate(w.created_at)],
                  ["更新时间", relativeTime(w.updated_at)],
                  ["在线 Runtime", `${w.runtime_online_count} / ${w.runtime_count}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between gap-3">
                    <span className="text-ink-muted">{k}</span>
                    <span className="font-semibold text-ink-soft">{v}</span>
                  </div>
                ))}
              </div>
              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-black/[0.025] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint"><Bot className="h-3 w-3" /> Agents</div>
                  <div className="mt-1 font-display text-xl font-extrabold">{w.agent_count}</div>
                </div>
                <div className="rounded-2xl bg-black/[0.025] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint"><Sparkles className="h-3 w-3" /> Skills</div>
                  <div className="mt-1 font-display text-xl font-extrabold">{w.skill_count}</div>
                </div>
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="overflow-hidden">
              <div className="p-6 pb-3">
                <h3 className="font-display text-lg font-bold tracking-[-0.025em]">按模型用量</h3>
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
                    {usage_by_model?.slice(0, 10).map((m: any) => (
                      <TableRow key={`${m.id}-${m.name}`}>
                        <TableCell>
                          <div className="font-mono text-xs font-bold text-ink">{m.name}</div>
                          <div className="mt-0.5 text-[10px] font-semibold text-ink-faint">{m.id}</div>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{formatTokens(m.total_tokens)}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatUSD(m.cost_usd)}
                          {m.unpriced_tokens > 0 && <span className="ml-1.5 text-[10px] font-semibold text-amber-600">未定价</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                    {!usage_by_model?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-ink-muted">暂无数据</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            <Card className="overflow-hidden">
              <div className="p-6 pb-3">
                <h3 className="font-display text-lg font-bold tracking-[-0.025em]">按 Agent 用量</h3>
                <p className="mt-1 text-xs text-ink-muted">近 30 天</p>
              </div>
              <CardContent className="px-2 pb-2 pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Agent</TableHead>
                      <TableHead className="text-right">Token</TableHead>
                      <TableHead className="text-right">成本</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usage_by_agent?.slice(0, 10).map((a: any) => (
                      <TableRow key={a.id}>
                        <TableCell>
                          <Link to={`/agents/${a.id}`} className="flex items-center gap-2.5 font-bold hover:text-brand-600">
                            <Avatar name={a.name} size="xs" />
                            {a.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{formatTokens(a.total_tokens)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatUSD(a.cost_usd)}</TableCell>
                      </TableRow>
                    ))}
                    {!usage_by_agent?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-ink-muted">暂无数据</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {tab === "members" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {members?.map((m: any) => (
            <Link key={m.user_id} to={`/users/${m.user_id}`} className="group flex items-center gap-3.5 rounded-[24px] border border-black/[0.06] bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
              <Avatar name={m.name} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate font-bold group-hover:text-brand-600">{m.name}</span>
                  <StatusBadge status={m.role} />
                </div>
                <div className="mt-0.5 truncate text-[11px] text-ink-muted">{m.email}</div>
                <div className="mt-1 text-[10px] text-ink-faint">加入于 {formatDate(m.created_at)}</div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {tab === "agents" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {agents?.map((a: any) => (
            <Link key={a.id} to={`/agents/${a.id}`} className="group rounded-[24px] border border-black/[0.06] bg-white p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={a.name} size="sm" status={a.archived_at ? "offline" : a.status === "working" ? "working" : "idle"} />
                  <div className="min-w-0">
                    <div className="truncate font-bold group-hover:text-brand-600">{a.name}</div>
                    <div className="truncate text-[10px] text-ink-muted">{a.runtime_name ?? "未绑定 Runtime"}</div>
                  </div>
                </div>
                <StatusBadge status={a.archived_at ? "archived" : a.status} />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {a.model ? <span className="max-w-full truncate rounded-full bg-black/[0.04] px-2.5 py-1 font-mono text-[10px] text-ink-soft">{a.model}</span> : null}
                <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-bold text-brand-700">{a.skill_count} Skills</span>
                {a.assigned_issue_count > 0 && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700">{a.done_issue_count}/{a.assigned_issue_count} Issues</span>}
                {a.owner_name && <span className="rounded-full bg-black/[0.04] px-2.5 py-1 text-[10px] text-ink-muted">{a.owner_name}</span>}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-2.5 text-[10px] text-ink-faint">
                <span>{a.description || "—"}</span>
                <span className="shrink-0">{relativeTime(a.updated_at)}</span>
              </div>
            </Link>
          ))}
          {!agents?.length && <div className="col-span-full py-12 text-center text-xs text-ink-muted">暂无 Agent</div>}
        </div>
      )}

      {tab === "skills" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {skills?.map((s: any) => (
            <Link key={s.id} to={`/skills/${s.id}`} className="group flex flex-col rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="flex items-start justify-between gap-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-100 to-teal-100 text-brand-600">
                  <Sparkles className="h-4 w-4" />
                </div>
                <span className="rounded-full bg-black/[0.04] px-2 py-0.5 font-mono text-[10px] text-ink-muted">rev {s.revision}</span>
              </div>
              <div className="mt-3 font-bold group-hover:text-brand-600">{s.name}</div>
              <p className="mt-1 line-clamp-2 flex-1 text-[11px] leading-relaxed text-ink-muted">{s.description || "暂无描述"}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-black/[0.05] pt-3 text-[10px] font-semibold text-ink-muted">
                <span>{s.agent_count} Agent</span>
                <span className="h-1 w-1 rounded-full bg-ink-faint" />
                <span>{s.version_count ?? 1} 版本</span>
                <span className="h-1 w-1 rounded-full bg-ink-faint" />
                <span>{s.file_count} 文件</span>
                <span className="h-1 w-1 rounded-full bg-ink-faint" />
                <span>{formatBytes(s.total_bytes ?? 0)}</span>
                <span className="ml-auto font-normal text-ink-faint">{relativeTime(s.updated_at)}</span>
              </div>
            </Link>
          ))}
          {!skills?.length && <div className="col-span-full py-12 text-center text-xs text-ink-muted">暂无 Skill</div>}
        </div>
      )}

      {tab === "projects" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects?.map((p: any) => (
            <div key={p.id} className="rounded-[24px] border border-black/[0.06] bg-white p-5 shadow-soft">
              <div className="flex items-start justify-between gap-2">
                <div className="font-bold">{p.title}</div>
                <StatusBadge status={p.status} />
              </div>
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-ink-muted">{p.description || "暂无描述"}</p>
              <div className="mt-3">
                <div className="flex items-center justify-between text-[10px] font-semibold text-ink-muted">
                  <span>Issue {p.done_issue_count ?? 0}/{p.issue_count ?? 0} 完成</span>
                  <span>{formatPercent(p.completion_rate ?? 0, 0)}</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.05]">
                  <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-400" style={{ width: `${Math.min(100, (p.completion_rate ?? 0) * 100)}%` }} />
                </div>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-black/[0.05] pt-3 text-[10px] text-ink-faint">
                <span>优先级 {p.priority}</span>
                <span>更新于 {relativeTime(p.updated_at)}</span>
              </div>
            </div>
          ))}
          {!projects?.length && <div className="col-span-full py-12 text-center text-xs text-ink-muted">暂无项目</div>}
        </div>
      )}

      {tab === "runtimes" && (
        <Card className="overflow-hidden">
          <CardContent className="px-2 pb-2 pt-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Runtime</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>Provider / 模式</TableHead>
                  <TableHead>设备</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>最后心跳</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runtimes?.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-bold">{r.custom_name || r.name}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="text-ink-muted">{r.provider} / {r.runtime_mode}</TableCell>
                    <TableCell className="max-w-xs truncate text-xs text-ink-muted">{r.device_info || "-"}</TableCell>
                    <TableCell className="text-ink-muted">{r.owner_name ?? "-"}</TableCell>
                    <TableCell className="text-ink-muted">{relativeTime(r.last_seen_at)}</TableCell>
                  </TableRow>
                ))}
                {!runtimes?.length && <TableRow><TableCell colSpan={6} className="py-10 text-center text-xs text-ink-muted">暂无 Runtime</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {tab === "issues" && (
        <Card className="overflow-hidden">
          <CardContent className="px-2 pb-2 pt-2">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>编号</TableHead>
                  <TableHead>标题</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead>优先级</TableHead>
                  <TableHead>项目</TableHead>
                  <TableHead>更新时间</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {issues?.map((i: any) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-mono text-xs font-semibold text-ink-faint">#{i.number}</TableCell>
                    <TableCell className="max-w-md truncate font-semibold">{i.title}</TableCell>
                    <TableCell><StatusBadge status={i.status} /></TableCell>
                    <TableCell className="text-xs text-ink-muted">{i.priority}</TableCell>
                    <TableCell className="text-xs text-ink-muted">{i.project_name ?? "-"}</TableCell>
                    <TableCell className="text-xs text-ink-muted">{relativeTime(i.updated_at)}</TableCell>
                  </TableRow>
                ))}
                {!issues?.length && <TableRow><TableCell colSpan={6} className="py-10 text-center text-xs text-ink-muted">暂无 Issue</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
