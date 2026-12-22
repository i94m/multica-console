import { useState } from "react";
import { buildQuery } from "@/lib/api";
import { RefreshButton } from "@/components/RefreshButton";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  FileText,
  MessageSquare,
  MessagesSquare,
  Paperclip,
  RefreshCw,
  Trophy,
} from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import {
  fillDailySeries,
  formatBytes,
  formatCompact,
  formatNumber,
  formatPercent,
  formatTokens,
  formatUSD,
  relativeTime,
  splitCompact,
} from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { ChartTooltip, categoryColor, axisTick } from "@/components/charts";
import { PageFoot, Ribbon, RibbonCell, SegBar, TickMeter } from "@/components/atlas";
import { WorkingAgentsPanel } from "@/components/WorkingAgentsPanel";
import { hasPermission, useAuth } from "@/auth";
import { ICO_CLASS, TONE_CLASS, TONE_VAR, toneFor } from "@/lib/tone";
import { useI18n } from "@/i18n";

const CATEGORY_STYLE: Record<string, { label: string; color: string }> = {
  done: { label: "已完成", color: "var(--status-success)" },
  started: { label: "进行中", color: "var(--status-running)" },
  unstarted: { label: "待开始", color: "var(--amber)" },
  closed: { label: "已关闭", color: "var(--neutral-mark)" },
};

export default function OverviewPage() {
  const { t } = useI18n();
  const { user } = useAuth();
  const canViewAgent = hasPermission(user, "agents");
  const [days, setDays] = useState(7);
  const [workspaceId, setWorkspaceId] = useState("");
  const workspaces = useFetch<{ items: { id: string; name: string }[] }>("/api/workspaces");
  const workspaceName = workspaces.data?.items.find((w) => w.id === workspaceId)?.name;
  const { data, loading, error, reload } = useFetch<any>(
    `/api/overview${buildQuery({ days, workspace_id: workspaceId })}`,
    15000,
  );

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;

  const { counts, tasks, usage_totals, trend, model_share, top_agents, failures, rollup, system, active_users } = data;
  const issueSummary = data.issue_summary ?? {};
  const collab = data.collab ?? {};
  const totalTaskDone = (tasks?.completed ?? 0) + (tasks?.failed ?? 0) + (tasks?.cancelled ?? 0);
  const successRate = totalTaskDone ? tasks.completed / totalTaskDone : 0;
  const runtimePct = counts.runtimes_total ? counts.runtimes_online / counts.runtimes_total : 0;
  const maxAgentTokens = Math.max(1, ...(top_agents ?? []).map((a: any) => a.tokens ?? 0));
  const totalModelTokens = (model_share ?? []).reduce((acc: number, m: any) => acc + (m.total_tokens ?? 0), 0) || 1;
  const hero = splitCompact(usage_totals.total_tokens);

  const chartData = fillDailySeries(trend, days, () => ({
    date: "",
    total_tokens: 0,
    tasks_completed: 0,
    tasks_failed: 0,
    tasks_cancelled: 0,
  }));
  const maxModel = Math.max(1, ...(model_share ?? []).slice(0, 6).map((m: any) => m.total_tokens ?? 0));

  const issueTotal = issueSummary.total ?? 0;
  const doneRate = issueSummary.done_rate ?? 0;
  const byCat: Record<string, number> = {};
  for (const c of issueSummary.by_category ?? []) byCat[c.category] = c.count ?? 0;
  const segOrder = ["started", "done", "unstarted", "closed"];
  const segs = segOrder
    .filter((k) => byCat[k])
    .map((k) => ({ value: byCat[k], color: CATEGORY_STYLE[k]?.color ?? "var(--neutral-mark)", label: CATEGORY_STYLE[k] ? t(CATEGORY_STYLE[k].label) : k }));
  const memberComments = collab.member_comments ?? 0;
  const agentComments = collab.agent_comments ?? 0;
  const commentTotal = collab.comments ?? memberComments + agentComments;
  const memberPct = commentTotal ? memberComments / commentTotal : 0;
  const agentPct = commentTotal ? agentComments / commentTotal : 0;

  const ledger = [
    { label: t("评论"), value: formatNumber(collab.comments ?? 0), sub: t("成员 {members} · Agent {agents}", { members: formatNumber(memberComments), agents: formatNumber(agentComments) }), icon: <MessageSquare className="h-3 w-3" />, tone: "cobalt" as const },
    { label: t("文档"), value: formatNumber(collab.docs ?? 0), sub: t("工作区知识库"), icon: <FileText className="h-3 w-3" />, tone: "teal" as const },
    { label: t("对话会话"), value: formatNumber(collab.chat_sessions ?? 0), sub: t("Agent 聊天记录"), icon: <MessagesSquare className="h-3 w-3" />, tone: "violet" as const },
    { label: t("附件"), value: formatNumber(collab.attachments ?? 0), sub: formatBytes(collab.attachment_bytes ?? 0), icon: <Paperclip className="h-3 w-3" />, tone: "amber" as const },
  ];

  const assetCells = [
    { label: t("用户"), value: formatNumber(counts.users), to: "/users" },
    { label: t("工作区"), value: formatNumber(counts.workspaces), to: "/workspaces" },
    { label: t("活跃 Agent"), value: formatNumber(counts.agents), to: "/agents" },
    { label: t("Skill"), value: formatNumber(counts.skills), to: "/skills" },
  ];

  return (
    <div>
      <PageHeader
        index="01"
        eyebrow="OVERVIEW"
        suffix={t("{workspace} · 近 {days} 天", { workspace: workspaceName || t("全部工作区"), days })}
        title={t("数据概览")}
        description={t("Multica 实例的 Token 流动、任务执行与运行节点，一屏掌握。")}
        actions={
          <>
            <Button asChild variant="secondary" size="sm">
              <Link to="/rankings">
                <Trophy className="h-3.5 w-3.5" /> {t("查看排行榜")}
              </Link>
            </Button>
            <Select value={workspaceId || SELECT_ALL} onValueChange={(v) => setWorkspaceId(v === SELECT_ALL ? "" : v)}>
              <SelectTrigger className="w-[160px]" aria-label={t("工作区筛选")} disabled={workspaces.loading}>
                <SelectValue placeholder={t("全部工作区")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SELECT_ALL}>{t("全部工作区")}</SelectItem>
                {workspaces.data?.items.map((w) => <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger className="w-[104px]">
                <SelectValue placeholder={t("时间范围")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">{t("近 {days} 天", { days: 7 })}</SelectItem>
                <SelectItem value="14">{t("近 {days} 天", { days: 14 })}</SelectItem>
                <SelectItem value="30">{t("近 {days} 天", { days: 30 })}</SelectItem>
                <SelectItem value="90">{t("近 {days} 天", { days: 90 })}</SelectItem>
                <SelectItem value="180">{t("近 {days} 天", { days: 180 })}</SelectItem>
              </SelectContent>
            </Select>
            <RefreshButton loading={loading} error={error} onRefresh={reload} />
          </>
        }
      />

      {/* Hero split */}
      <section className="hero">
        <div className="hero-main">
          <div className="hero-head">
            <div>
              <div className="kicker">
                <span className="tick lime" /> {t("TOKEN 流量")}
              </div>
              <div className="hero-big">
                <span className="hero-num">{hero.num}</span>
                {hero.unit && <span className="hero-unit">{hero.unit}</span>}
              </div>
              <div className="hero-meta">
                <span>
                  {t("输入")} <b>{formatTokens(usage_totals.input_tokens)}</b>
                </span>
                <span className="sep" />
                <span>
                  {t("输出")} <b>{formatTokens(usage_totals.output_tokens)}</b>
                </span>
                <span className="sep" />
                <span>
                  {t("缓存读取")} <b>{formatTokens(usage_totals.cache_read_tokens)}</b>
                </span>
                <span className="sep" />
                <span>
                  {t("覆盖")} <b>{model_share?.length ?? 0}</b> {t("个模型")} / <b>{counts.workspaces}</b> {t("个工作区")}
                </span>
              </div>
            </div>
            <span className="tag cobalt">
              <span className="tick" style={{ width: 5, height: 5 }} />
              {t("{count} 次执行", { count: formatNumber(usage_totals.tasks) })}
            </span>
          </div>

          <div className="hero-chart-wrap">
            <div className="hero-chart">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ left: 0, right: 4, top: 8, bottom: 0 }}>
                  <defs>
                    <linearGradient id="heroFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--cobalt)" stopOpacity={0.16} />
                      <stop offset="100%" stopColor="var(--cobalt)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="2 5" stroke="var(--line)" vertical={false} />
                  <XAxis
                    dataKey="date"
                    tickFormatter={(v) => v.slice(5)}
                    tick={axisTick}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={34}
                  />
                  <YAxis
                    tickFormatter={(v) => formatCompact(v)}
                    tick={axisTick}
                    axisLine={false}
                    tickLine={false}
                    width={40}
                  />
                  <Tooltip
                    content={<ChartTooltip formatter={(v) => formatTokens(v)} />}
                    cursor={{ stroke: "var(--chart-cursor)", strokeDasharray: "3 4" }}
                  />
                  <Area
                    type="monotone"
                    dataKey="total_tokens"
                    name={t("总 Token")}
                    stroke="var(--cobalt)"
                    strokeWidth={2}
                    fill="url(#heroFill)"
                    dot={false}
                    activeDot={{ r: 4, fill: "var(--surface)", stroke: "var(--cobalt)", strokeWidth: 2 }}
                    isAnimationActive={false}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <aside className="hero-side">
          <div className="side-block">
            <div className="runtime-row">
              <div>
                <h2 className="side-title">{t("RUNTIME 在线")}</h2>
                <div className="runtime-num">
                  {formatNumber(counts.runtimes_online)}
                  <small>/ {formatNumber(counts.runtimes_total)}</small>
                </div>
              </div>
              <div className="rate-badge">
                {formatPercent(runtimePct, 0)}
                <small>{t("在线率")}</small>
              </div>
            </div>
            {counts.runtimes_total > 0 ? (
              <TickMeter total={counts.runtimes_total} on={counts.runtimes_online} />
            ) : (
              <p className="runtime-empty">{t("暂无 Runtime 节点")}</p>
            )}
            <div className="runtime-legend">
              <span>
                <i />
                {t("在线")} {formatNumber(counts.runtimes_online)}
              </span>
              <span>
                <i className="off" />
                {t("离线")} {formatNumber(Math.max(0, counts.runtimes_total - counts.runtimes_online))}
              </span>
              <span className="runtime-heartbeat">{t("实时心跳")}</span>
            </div>
          </div>
          <div className="side-block asset-block">
            <div className="asset-head">
              <h2 className="side-title">{workspaceId ? t("工作区资产") : t("实例资产")}</h2>
              <span className="asset-eyebrow" lang="en">{workspaceId ? "WORKSPACE" : "INSTANCE"}</span>
            </div>
            <div className="asset-grid">
              {assetCells.map((c) => (
                <Link key={c.label} to={c.to} className="asset-cell">
                  <div className="k">{c.label}</div>
                  <div className="v">{c.value}</div>
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </section>

      {/* KPI ribbon */}
      <Ribbon style={{ marginTop: 16 }}>
        <RibbonCell
          label={t("{days} 天任务", { days })}
          tone="cobalt"
          value={formatNumber(tasks.total)}
          sub={
            <>
              {t("成功")} <b>{formatNumber(tasks.completed)}</b> · {t("失败")} <b>{formatNumber(tasks.failed)}</b> · {t("取消")} <b>{formatNumber(tasks.cancelled)}</b>
            </>
          }
        />
        <RibbonCell
          label={t("任务成功率")}
          tone="teal"
          value={totalTaskDone ? (successRate * 100).toFixed(1) : "-"}
          unit={totalTaskDone ? "%" : undefined}
          meter={successRate}
          sub={
            <>
              {t("进行中")} <b>{formatNumber(tasks.active)}</b> · {t("近 7 天")} <b>{formatNumber(data.tasks_7d?.total ?? 0)}</b> {t("个任务")}
            </>
          }
        />
        <RibbonCell
          label={t("{days} 天估算成本", { days })}
          tone="amber"
          value={formatUSD(usage_totals.cost_usd)}
          sub={
            usage_totals.unpriced_tokens > 0 ? (
              <>
                {t("含未定价 Token")} <b>{formatTokens(usage_totals.unpriced_tokens)}</b> · <span className="warn">{t("按公开价目估算")}</span>
              </>
            ) : (
              t("按 Provider 上报 / 公开价目估算")
            )
          }
        />
        <RibbonCell
          label={t("活跃用户")}
          tone="violet"
          value={formatNumber(active_users?.["7d"] ?? 0)}
          sub={
            <>
              {workspaceId ? t("成员近 7 天客户端活跃") : t("近 7 天活跃")} · {t("近 30 天")} <b>{formatNumber(active_users?.["30d"] ?? 0)}</b> {t("人")}
            </>
          }
        />
      </Ribbon>

      <WorkingAgentsPanel
        agents={data.working_agents ?? []}
        total={data.working_agents_total ?? 0}
        canViewAgent={canViewAgent}
      />

      {/* Issue completion + collaboration */}
      <section className="row">
        <div className="panel panel-pad col-5">
          <div className="panel-head">
            <div>
              <div className="panel-title">{t("Issue 完成度")}</div>
              <div className="panel-sub">{t("{workspace}当前 Issue 状态分布", { workspace: workspaceName || t("全部工作区") })}</div>
            </div>
            <span className="tag mono">{formatNumber(issueTotal)} TOTAL</span>
          </div>
          <div className="completion-top">
            <div>
              <div className="completion-num">
                {issueTotal ? (doneRate * 100).toFixed(1) : "-"}
                <small style={{ fontSize: 22, fontWeight: 750, color: "var(--ink-faint)", marginLeft: 2 }}>%</small>
              </div>
              <div className="completion-note">
                <b>{formatNumber(issueSummary.done ?? 0)}</b> / {formatNumber(issueTotal)} {t("已完成")}
              </div>
            </div>
            <div className="chips" style={{ justifyContent: "flex-end", maxWidth: 230 }}>
              {segOrder
                .filter((k) => byCat[k])
                .map((k) => (
                  <span key={k}>
                    <i style={{ width: 6, height: 6, borderRadius: 2, background: CATEGORY_STYLE[k].color, display: "inline-block" }} />
                    {t(CATEGORY_STYLE[k].label)} <em>{formatNumber(byCat[k])}</em>
                  </span>
                ))}
            </div>
          </div>
          <SegBar segments={segs} />
          <div className="seglegend">
            {segOrder
              .filter((k) => byCat[k])
              .map((k) => (
                <span key={k}>
                  <i style={{ background: CATEGORY_STYLE[k].color }} />
                  {t(CATEGORY_STYLE[k].label)} <b>{issueTotal ? formatPercent(byCat[k] / issueTotal, 1) : "-"}</b>
                </span>
              ))}
          </div>
          <div className="stat-foot">
            <div>
              <div className="k">{t("待推进")}</div>
              <div className="v">{formatNumber(issueSummary.open ?? 0)}</div>
            </div>
            <div>
              <div className="k">{t("总 Issue")}</div>
              <div className="v">{formatNumber(issueTotal)}</div>
            </div>
            <div>
              <div className="k">{t("工作区")}</div>
              <div className="v">{formatNumber(counts.workspaces)}</div>
            </div>
          </div>
        </div>

        <div className="panel panel-pad col-7">
          <div className="panel-head">
            <div>
              <div className="panel-title">{t("协作与内容资产")}</div>
              <div className="panel-sub">{t("成员与 Agent 的讨论、文档沉淀、对话与附件")}</div>
            </div>
            <span className="tag">{t("累计数据")}</span>
          </div>
          <div className="asset-ledger" style={{ borderTop: 0, marginTop: 6 }}>
            {ledger.map((item) => (
              <div key={item.label} className="ledger-cell">
                <div className="ledger-head">
                  <span className={`ledger-ico ${ICO_CLASS[item.tone]}`}>{item.icon}</span>
                  {item.label}
                </div>
                <div className="ledger-val">{item.value}</div>
                <div className="ledger-sub" title={item.sub}>
                  {item.sub}
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 18, paddingTop: 16, borderTop: "1px solid var(--line-soft)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 9 }}>
              <span className="kicker">{t("评论贡献构成")}</span>
              <span style={{ fontSize: 10.5, color: "var(--ink-muted)" }}>
                {t("成员")} <b className="mono" style={{ color: "var(--ink-soft)", fontWeight: 600 }}>{formatNumber(memberComments)}</b> · {t("Agent")}{" "}
                <b className="mono" style={{ color: "var(--ink-soft)", fontWeight: 600 }}>{formatNumber(agentComments)}</b>
              </span>
            </div>
            <SegBar
              height={7}
              segments={[
                { value: memberComments, color: "var(--violet)", label: t("成员评论") },
                { value: agentComments, color: "var(--cobalt)", label: t("Agent 评论") },
              ]}
            />
            <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 18px", marginTop: 11, fontSize: 10.5, color: "var(--ink-muted)" }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <i style={{ width: 7, height: 7, borderRadius: 2, background: "var(--violet)", display: "inline-block" }} />
                {t("成员评论")} {formatPercent(memberPct, 1)}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <i style={{ width: 7, height: 7, borderRadius: 2, background: "var(--cobalt)", display: "inline-block" }} />
                {t("Agent 评论")} {formatPercent(agentPct, 1)}
              </span>
              <span style={{ marginLeft: "auto", fontFamily: "var(--mono)", fontSize: 9.5, color: "var(--ink-faint)" }}>
                {t("累计 · {count} 个工作区", { count: counts.workspaces })}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Charts row */}
      <section className="row">
        <div className="panel panel-pad col-7 task-trend-panel">
          <div className="panel-head" style={{ marginBottom: 12 }}>
            <div>
              <div className="panel-title">{t("任务趋势")}</div>
              <div className="panel-sub">{t("按创建日期统计成功、失败与取消任务")}</div>
            </div>
            <div className="legend">
              <span>
                <i style={{ background: "var(--status-success)" }} />
                {t("成功")}
              </span>
              <span>
                <i style={{ background: "var(--status-failure)" }} />
                {t("失败")}
              </span>
              <span>
                <i style={{ background: "var(--neutral-mark)" }} />
                {t("取消")}
              </span>
            </div>
          </div>
          <div className="task-trend-chart">
            <div className="task-trend-chart-inner">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ left: 0, right: 8, top: 8, bottom: 0 }} barCategoryGap="26%">
                <CartesianGrid strokeDasharray="2 5" stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={30} height={24} tickMargin={8} />
                <YAxis allowDecimals={false} tickFormatter={formatCompact} tick={axisTick} axisLine={false} tickLine={false} width={36} tickMargin={6} />
                <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--hover)" }} />
                <Bar dataKey="tasks_completed" name={t("成功")} stackId="a" fill="var(--status-success)" isAnimationActive={false} />
                <Bar dataKey="tasks_failed" name={t("失败")} stackId="a" fill="var(--status-failure)" isAnimationActive={false} />
                <Bar dataKey="tasks_cancelled" name={t("取消")} stackId="a" fill="var(--neutral-mark)" radius={[1.5, 1.5, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="panel panel-pad col-5">
          <div className="panel-head" style={{ marginBottom: 12 }}>
            <div>
              <div className="panel-title">{t("模型用量分布")}</div>
              <div className="panel-sub">{t("按 Token 总量排序 · Top 6")}</div>
            </div>
            <span className="tag mono">{formatTokens(totalModelTokens)}</span>
          </div>
          {model_share?.length ? (
            <div className="model-list">
              {model_share.slice(0, 6).map((m: any, i: number) => (
                <div className="model-row" key={`${m.id}-${m.name}`}>
                  <span className="model-rank">{String(i + 1).padStart(2, "0")}</span>
                  <div className="model-main">
                    <div className="model-name" title={`${m.id} / ${m.name}`}>
                      <i style={{ background: categoryColor(m.name ?? m.id ?? "") }} />
                      {m.name}
                    </div>
                    <div className="model-track">
                      <b
                        style={{
                          width: `${Math.max(2, ((m.total_tokens ?? 0) / maxModel) * 100)}%`,
                          background: categoryColor(m.name ?? m.id ?? ""),
                        }}
                      />
                    </div>
                  </div>
                  <div className="model-val">
                    {formatTokens(m.total_tokens)}
                    <small>{formatPercent((m.total_tokens ?? 0) / totalModelTokens, 0)}</small>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="py-16 text-center text-xs text-ink-muted">{t("暂无用量数据")}</p>
          )}
        </div>
      </section>

      {/* Bottom row */}
      <section className="row">
        <div className="panel panel-pad col-7">
          <div className="panel-head" style={{ marginBottom: 10 }}>
            <div>
              <div className="panel-title">{t("活跃 Agent 排行")}</div>
              <div className="panel-sub">{t("近 {days} 天 Token 用量最高的 Agent", { days })}</div>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/agents">
                {t("查看全部")} <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          </div>
          <div className="rank-list">
            {(top_agents ?? []).map((a: any, idx: number) => {
              const tone = toneFor(a.name);
              return (
                <Link key={a.id} to={`/agents/${a.id}`} className="rank-row" style={{ color: "inherit", textDecoration: "none" }}>
                  <span className="rank-no">{String(idx + 1).padStart(2, "0")}</span>
                  <span className={`rank-av ${TONE_CLASS[tone]}`}>{(a.name || "?").slice(0, 1).toUpperCase()}</span>
                  <div className="rank-id">
                    <b>{a.name}</b>
                    <small>
                      {t("{workspace} · {count} 任务", { workspace: a.workspace_name, count: formatNumber(a.tasks) })}
                    </small>
                  </div>
                  <div className="rank-track">
                    <b style={{ width: `${Math.max(4, (a.tokens / maxAgentTokens) * 100)}%`, background: TONE_VAR[tone] }} />
                  </div>
                  <span className="rank-val">{formatTokens(a.tokens)}</span>
                  <span className="rank-rate">
                    {a.completed + a.failed + a.cancelled > 0 ? formatPercent(a.success_rate, 1) : "-"}
                  </span>
                </Link>
              );
            })}
            {!top_agents?.length && <p className="py-10 text-center text-xs text-ink-muted">{t("暂无数据")}</p>}
          </div>
        </div>

        <div className="col-5" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="panel panel-pad">
            <div className="panel-head" style={{ marginBottom: 12 }}>
              <div>
                <div className="panel-title">{t("失败原因")}</div>
                <div className="panel-sub">{t("近 {days} 天失败任务分布", { days })}</div>
              </div>
              <span
                className="pill"
                style={{ color: "var(--danger)", background: "var(--danger-bg)", border: "1px solid rgba(180,35,24,.14)" }}
              >
                {t("{count} 次失败", { count: formatNumber(tasks.failed) })}
              </span>
            </div>
            <div className="fail-list">
              {failures?.length ? (
                failures.slice(0, 5).map((f: any) => (
                  <div key={f.reason} className="fail-item">
                    <span className="fail-name" title={f.reason}>
                      {f.reason}
                    </span>
                    <span className="fail-count">{f.count}</span>
                    <div className="fail-bar">
                      <i style={{ width: `${Math.max(6, (f.count / failures[0].count) * 100)}%` }} />
                    </div>
                  </div>
                ))
              ) : (
                <p className="py-6 text-center text-xs text-ink-muted">{t("近 {days} 天没有失败任务", { days })}</p>
              )}
            </div>
          </div>

          <div className="panel panel-pad" style={{ flex: 1 }}>
            <div className="panel-head" style={{ marginBottom: 8 }}>
              <div>
                <div className="panel-title">{t("系统状态")}</div>
                <div className="panel-sub">{t("实例级运行与汇总延迟")}</div>
              </div>
              <span className="sys-status">
                <i />
                {t("运行正常")}
              </span>
            </div>
            <div className="sys-list">
              <div className="sys-row">
                <span>{t("数据库大小")}</span>
                <b>{formatBytes(system?.db_size_bytes)}</b>
              </div>
              <div className="sys-row">
                <span>{t("Multica 版本")}</span>
                <b>{system?.version ?? "-"}</b>
              </div>
              <div className="sys-row">
                <span>{t("用量汇总延迟")}</span>
                <b>{rollup?.watermark_at ? relativeTime(rollup.watermark_at) : "-"}</b>
              </div>
              <div className="sys-row">
                <span>{t("上次汇总完成")}</span>
                <b>{rollup?.last_run_finished_at ? relativeTime(rollup.last_run_finished_at) : "-"}</b>
              </div>
              {rollup?.last_error && (
                <div className="sys-row" style={{ color: "var(--danger)" }}>
                  <span>{t("汇总报错")}</span>
                  <b style={{ color: "var(--danger)" }} className="truncate">
                    {rollup.last_error}
                  </b>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <PageFoot left={t("每 15 秒自动刷新 · 数据每 30–60 秒聚合")} right="ATLAS / CONSOLE 1.0" />
    </div>
  );
}
