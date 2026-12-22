import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { fillDailySeries, formatBytes, formatCompact, formatDate, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime, splitCompact } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock, SectionTabs } from "@/components/ui/misc";
import { RefreshButton } from "@/components/RefreshButton";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { ChartTooltip, axisTick } from "@/components/charts";
import { NoteStrip, PageFoot, Ribbon, RibbonCell, SegBar } from "@/components/atlas";
import { TONE_CLASS, toneFor } from "@/lib/tone";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n } from "@/i18n";

const CATEGORY_STYLE: Record<string, { label: string; color: string }> = {
  done: { label: "已完成", color: "var(--status-success)" },
  started: { label: "进行中", color: "var(--status-running)" },
  unstarted: { label: "待开始", color: "var(--amber)" },
  closed: { label: "已关闭", color: "var(--neutral-mark)" },
};

export default function WorkspaceDetailPage() {
  const { t } = useI18n();
  const { id } = useParams();
  const [tab, setTab] = useState("overview");
  const { data, loading, error, reload } = useFetch<any>(`/api/workspaces/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { workspace: w, members, agents, skills, projects, runtimes, issues, issue_summary: issueSummary, collab, usage_totals, usage_series, usage_by_model, usage_by_agent } = data;

  const tabs = [
    { key: "overview", label: t("概览") },
    { key: "members", label: t("成员"), count: members?.length },
    { key: "agents", label: t("Agent"), count: agents?.length },
    { key: "skills", label: t("Skill"), count: skills?.length },
    { key: "projects", label: t("项目"), count: projects?.length },
    { key: "runtimes", label: "Runtime", count: runtimes?.length },
    { key: "issues", label: "Issue", count: issues?.length },
  ];

  const issueTotal = issueSummary?.total ?? 0;
  const doneRate = issueSummary?.done_rate ?? 0;
  const byCat: Record<string, number> = {};
  for (const c of issueSummary?.by_category ?? []) byCat[c.category] = c.count ?? 0;
  const segOrder = ["started", "done", "unstarted", "closed"];
  const segs = segOrder
    .filter((k) => byCat[k])
    .map((k) => ({ value: byCat[k], color: CATEGORY_STYLE[k]?.color ?? "var(--neutral-mark)", label: t(CATEGORY_STYLE[k]?.label ?? k) }));
  const series = fillDailySeries(usage_series, 30, () => ({ date: "", total_tokens: 0 }));
  const totalSplit = splitCompact(usage_totals.total_tokens);
  const tone = toneFor(w.name);
  const collabCells = [
    { label: t("评论"), value: formatNumber(collab?.comments_30d ?? 0), sub: t("成员与 Agent 讨论") },
    { label: t("文档"), value: formatNumber(collab?.docs_30d ?? 0), sub: t("新增知识库文档") },
    { label: t("对话会话"), value: formatNumber(collab?.chat_sessions_30d ?? 0), sub: t("新建 Agent 会话") },
    { label: t("附件"), value: formatNumber(collab?.attachments_30d ?? 0), sub: formatBytes(collab?.attachment_bytes_30d ?? 0) },
    { label: t("活跃用户"), value: formatNumber(collab?.active_users_30d ?? 0), sub: t("发起过任务") },
    { label: t("任务成功率"), value: formatPercent(collab?.success_rate_30d ?? 0, 1), sub: t("{count} 次任务", { count: formatNumber(collab?.tasks_30d ?? 0) }) },
  ];

  const rowStyle: React.CSSProperties = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    padding: "12px 24px",
    borderTop: "1px solid var(--line-soft)",
    color: "inherit",
    textDecoration: "none",
  };

  return (
    <div>
      <Breadcrumb items={[{ label: t("工作区"), to: "/workspaces" }, { label: w.name }]} />

      <section className="masthead animate-fade-up">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16, minWidth: 0 }}>
          <div className={`dir-tile ${TONE_CLASS[tone]}`} style={{ width: 52, height: 52, fontSize: 21, borderRadius: 13 }}>
            {(w.name || "W").slice(0, 1).toUpperCase()}
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="eyebrow">
              <span className="idx">04</span>
              <span className="sep">/</span>
              <span>WORKSPACE</span>
              <span className="sep">·</span>
              <span>{w.slug}</span>
            </div>
            <h1 style={{ marginTop: 8 }}>{w.name}</h1>
            <div className="chips" style={{ marginTop: 10 }}>
              {w.issue_prefix && <span>{t("前缀")} <em>{w.issue_prefix}</em></span>}
              <span>{t("创建于")} <em>{formatDate(w.created_at)}</em></span>
              <span>{t("最近任务")} <em>{w.last_task_at ? relativeTime(w.last_task_at) : "-"}</em></span>
              <span>{t("在线 Runtime")} <em>{w.runtime_online_count} / {w.runtime_count}</em></span>
            </div>
            {w.description && <p>{w.description}</p>}
          </div>
        </div>
        <div className="actions">
          <RefreshButton loading={loading} error={error} onRefresh={reload} />
        </div>
      </section>

      <Ribbon>
        <RibbonCell
          label={t("成员 / AGENT")}
          tone="cobalt"
          value={`${w.member_count} / ${w.agent_count}`}
          sub={<><b>{w.skill_count}</b> {t("个 Skill")} · <b>{w.project_count}</b> {t("个项目")}</>}
        />
        <RibbonCell
          label={t("ISSUE 完成度")}
          tone="teal"
          value={issueTotal ? (doneRate * 100).toFixed(1) : "-"}
          unit={issueTotal ? "%" : undefined}
          meter={doneRate}
          sub={<>{t("已完成")} <b>{formatNumber(issueSummary?.done ?? 0)}</b> / {formatNumber(issueTotal)} · {t("待推进")} <b>{formatNumber(issueSummary?.open ?? 0)}</b></>}
        />
        <RibbonCell
          label={t("近 30 天 TOKEN")}
          tone="violet"
          value={totalSplit.num}
          unit={totalSplit.unit}
          sub={<>{t("输入")} <b>{formatTokens(usage_totals.input_tokens)}</b> · {t("输出")} <b>{formatTokens(usage_totals.output_tokens)}</b></>}
        />
        <RibbonCell
          label={t("近 30 天估算成本")}
          tone="amber"
          value={formatUSD(usage_totals.cost_usd)}
          sub={usage_totals.unpriced_tokens > 0 ? <>{t("含未定价 Token")} <b>{formatTokens(usage_totals.unpriced_tokens)}</b></> : t("按上报 / 价目估算")}
        />
      </Ribbon>

      <SectionTabs tabs={tabs} active={tab} onChange={setTab} className="mt-[22px]" />

      {tab === "overview" && (
        <>
          <section className="row" style={{ marginTop: 0 }}>
            <div className="panel panel-pad col-5">
              <div className="panel-head">
                <div>
                  <div className="panel-title">{t("Issue 完成度")}</div>
                  <div className="panel-sub">{t("工作区当前 Issue 状态分布（含近 30 天新增 / 完成）")}</div>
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
                    {t("已完成")} <b>{formatNumber(issueSummary?.done ?? 0)}</b> / {formatNumber(issueTotal)}
                  </div>
                </div>
                <div className="chips" style={{ justifyContent: "flex-end", maxWidth: 230 }}>
                  {segOrder.filter((k) => byCat[k]).map((k) => (
                    <span key={k}>
                      <i style={{ width: 6, height: 6, borderRadius: 2, background: CATEGORY_STYLE[k].color, display: "inline-block" }} />
                      {t(CATEGORY_STYLE[k].label)} <em>{formatNumber(byCat[k])}</em>
                    </span>
                  ))}
                </div>
              </div>
              <SegBar segments={segs} />
              <div className="seglegend">
                {segOrder.filter((k) => byCat[k]).map((k) => (
                  <span key={k}>
                    <i style={{ background: CATEGORY_STYLE[k].color }} />
                    {t(CATEGORY_STYLE[k].label)} <b>{issueTotal ? formatPercent(byCat[k] / issueTotal, 1) : "-"}</b>
                  </span>
                ))}
              </div>
              <div className="stat-foot">
                <div>
                  <div className="k">{t("近 30 天新增")}</div>
                  <div className="v">{formatNumber(issueSummary?.created_30d ?? 0)}</div>
                </div>
                <div>
                  <div className="k">{t("近 30 天完成")}</div>
                  <div className="v">{formatNumber(issueSummary?.done_30d ?? 0)}</div>
                </div>
                <div>
                  <div className="k">{t("待推进")}</div>
                  <div className="v">{formatNumber(issueSummary?.open ?? 0)}</div>
                </div>
              </div>
            </div>

            <div className="panel panel-pad col-7">
              <div className="panel-head">
                <div>
                  <div className="panel-title">{t("协作与内容（近 30 天）")}</div>
                  <div className="panel-sub">{t("讨论、文档、对话、附件与任务完成情况")}</div>
                </div>
                <span className="tag">30 DAYS</span>
              </div>
              <div className="asset-ledger collab-ledger">
                {collabCells.map((item) => (
                  <div key={item.label} className="ledger-cell">
                    <div className="ledger-head">{item.label}</div>
                    <div className="ledger-val" style={{ fontSize: 23 }}>{item.value}</div>
                    <div className="ledger-sub">{item.sub}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="row">
            <div className="panel panel-pad col-8 trend-fill-panel">
              <div className="panel-head" style={{ marginBottom: 8 }}>
                <div>
                  <div className="panel-title">{t("近 30 天 Token 趋势")}</div>
                  <div className="panel-sub">{t("该工作区全部 Agent 与模型")}</div>
                </div>
                <span className="tag cobalt mono">{formatTokens(usage_totals.total_tokens)}</span>
              </div>
              <div className="trend-fill-chart">
                <div className="trend-fill-chart-inner">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={series} margin={{ left: 0, right: 6, top: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="wsTok" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="var(--cobalt)" stopOpacity={0.16} />
                        <stop offset="100%" stopColor="var(--cobalt)" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="2 5" stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={30} />
                    <YAxis tickFormatter={(v) => formatCompact(v)} tick={axisTick} axisLine={false} tickLine={false} width={44} />
                    <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} cursor={{ stroke: "var(--chart-cursor)", strokeDasharray: "3 4" }} />
                    <Area type="monotone" dataKey="total_tokens" name={t("总 Token")} stroke="var(--cobalt)" strokeWidth={2} fill="url(#wsTok)" dot={false} activeDot={{ r: 4, fill: "var(--surface)", stroke: "var(--cobalt)", strokeWidth: 2 }} isAnimationActive={false} />
                  </AreaChart>
                </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="panel panel-pad col-4">
              <div className="panel-head" style={{ marginBottom: 8 }}>
                <div className="panel-title">{t("工作区信息")}</div>
                <span className="tag mono">INFO</span>
              </div>
              <div className="sys-list">
                {[
                  [t("名称"), w.name],
                  ["Slug", w.slug],
                  [t("Issue 前缀"), w.issue_prefix || "-"],
                  [t("创建时间"), formatDate(w.created_at)],
                  [t("更新时间"), relativeTime(w.updated_at)],
                  [t("在线 Runtime"), `${w.runtime_online_count} / ${w.runtime_count}`],
                ].map(([k, v]) => (
                  <div key={k} className="sys-row">
                    <span>{k}</span>
                    <b>{v}</b>
                  </div>
                ))}
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--line-soft)" }}>
                <div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8.5, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--ink-faint)" }}>AGENTS</div>
                  <div style={{ marginTop: 4, fontSize: 22, fontWeight: 800, letterSpacing: "-.04em" }}>{w.agent_count}</div>
                </div>
                <div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8.5, letterSpacing: ".12em", textTransform: "uppercase", color: "var(--ink-faint)" }}>SKILLS</div>
                  <div style={{ marginTop: 4, fontSize: 22, fontWeight: 800, letterSpacing: "-.04em" }}>{w.skill_count}</div>
                </div>
              </div>
            </div>
          </section>

          <section className="row">
            <div className="panel col-6" style={{ overflow: "hidden" }}>
              <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
                <div>
                  <div className="panel-title">{t("按模型用量")}</div>
                  <div className="panel-sub">{t("近 30 天")}</div>
                </div>
                <span className="tag mono">{t("{count} 模型", { count: usage_by_model?.length ?? 0 })}</span>
              </div>
              <div style={{ padding: "0 12px 12px" }}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("模型")}</TableHead>
                      <TableHead className="text-right">Token</TableHead>
                      <TableHead className="text-right">{t("成本")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usage_by_model?.slice(0, 10).map((m: any) => (
                      <TableRow key={`${m.id}-${m.name}`}>
                        <TableCell>
                          <div className="font-mono text-[11px] font-bold text-ink">{m.name}</div>
                          <div className="mt-0.5 text-[9.5px] text-ink-faint">{m.id}</div>
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums">{formatTokens(m.total_tokens)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">
                          {formatUSD(m.cost_usd)}
                          {m.unpriced_tokens > 0 && <span className="ml-1.5 text-[9.5px] font-semibold text-warning">{t("未定价")}</span>}
                        </TableCell>
                      </TableRow>
                    ))}
                    {!usage_by_model?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-ink-muted">{t("暂无数据")}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </div>

            <div className="panel col-6" style={{ overflow: "hidden" }}>
              <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
                <div>
                  <div className="panel-title">{t("按 Agent 用量")}</div>
                  <div className="panel-sub">{t("近 30 天")}</div>
                </div>
                <span className="tag mono">{usage_by_agent?.length ?? 0} {t("Agents")}</span>
              </div>
              <div style={{ padding: "0 12px 12px" }}>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("Agent")}</TableHead>
                      <TableHead className="text-right">Token</TableHead>
                      <TableHead className="text-right">{t("成本")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {usage_by_agent?.slice(0, 10).map((a: any) => (
                      <TableRow key={a.id}>
                        <TableCell>
                          <Link to={`/agents/${a.id}`} className="flex items-center gap-2.5 font-bold text-ink hover:text-cobalt-700">
                            <Avatar name={a.name} size="xs" />
                            {a.name}
                          </Link>
                        </TableCell>
                        <TableCell className="text-right font-mono font-semibold tabular-nums">{formatTokens(a.total_tokens)}</TableCell>
                        <TableCell className="text-right font-mono tabular-nums">{formatUSD(a.cost_usd)}</TableCell>
                      </TableRow>
                    ))}
                    {!usage_by_agent?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-ink-muted">{t("暂无数据")}</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
            </div>
          </section>
        </>
      )}

      {tab === "members" && (
        <div className="panel" style={{ overflow: "hidden" }}>
          {members?.map((m: any, i: number) => (
            <Link key={m.user_id} to={`/users/${m.user_id}`} style={{ ...rowStyle, borderTop: i === 0 ? 0 : rowStyle.borderTop }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <Avatar name={m.name} size="md" />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 750 }}>{m.name}</span>
                    <StatusBadge status={m.role} />
                  </div>
                  <div style={{ marginTop: 3, fontSize: 10.5, color: "var(--ink-muted)" }}>{m.email}</div>
                </div>
              </div>
              <div style={{ fontFamily: "var(--mono)", fontSize: 9, color: "var(--ink-faint)" }}>{t("加入于 {date}", { date: formatDate(m.created_at) })}</div>
            </Link>
          ))}
          {!members?.length && <div className="py-12 text-center text-xs text-ink-muted">{t("暂无成员")}</div>}
        </div>
      )}

      {tab === "agents" && (
        <div className="panel" style={{ overflow: "hidden" }}>
          {agents?.map((a: any, i: number) => (
            <Link key={a.id} to={`/agents/${a.id}`} style={{ ...rowStyle, borderTop: i === 0 ? 0 : rowStyle.borderTop }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
                <Avatar name={a.name} size="md" status={a.archived_at ? "offline" : a.status === "working" ? "working" : "idle"} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 750 }}>{a.name}</span>
                    <StatusBadge status={a.archived_at ? "archived" : a.status} />
                  </div>
                  <div style={{ marginTop: 3, fontSize: 10.5, color: "var(--ink-muted)" }}>
                    {a.runtime_name ?? t("未绑定 Runtime")} · {a.owner_name ?? "-"}
                  </div>
                </div>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 6 }}>
                {a.model ? <span className="tag mono">{a.model}</span> : null}
                <span className="tag cobalt">{a.skill_count} {t("Skills")}</span>
                {a.assigned_issue_count > 0 && <span className="tag">{a.done_issue_count}/{a.assigned_issue_count} Issues</span>}
              </div>
            </Link>
          ))}
          {!agents?.length && <div className="py-12 text-center text-xs text-ink-muted">{t("暂无 Agent")}</div>}
        </div>
      )}

      {tab === "skills" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {skills?.map((s: any) => (
            <Link key={s.id} to={`/skills/${s.id}`} className="panel" style={{ display: "flex", flexDirection: "column", padding: 20, color: "inherit", textDecoration: "none" }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <span className={`dir-tile ${TONE_CLASS[toneFor(s.name)]}`} style={{ width: 38, height: 38, borderRadius: 10, fontSize: 15 }}>
                  ✦
                </span>
                <span className="tag mono">rev {s.revision}</span>
              </div>
              <div style={{ marginTop: 12, fontSize: 14, fontWeight: 800, letterSpacing: "-.02em" }}>{s.name}</div>
              <p style={{ marginTop: 5, flex: 1, fontSize: 11, lineHeight: 1.55, color: "var(--ink-muted)" }}>{s.description || t("暂无描述")}</p>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, marginTop: 12, paddingTop: 11, borderTop: "1px solid var(--line-soft)", fontSize: 9.5, fontFamily: "var(--mono)", color: "var(--ink-muted)" }}>
                <span>{s.agent_count} {t("Agent")}</span>
                <span>{t("{count} 版本", { count: s.version_count ?? 1 })}</span>
                <span>{t("{count} 文件", { count: s.file_count })}</span>
                <span>{formatBytes(s.total_bytes ?? 0)}</span>
                <span style={{ marginLeft: "auto", color: "var(--ink-faint)" }}>{relativeTime(s.updated_at)}</span>
              </div>
            </Link>
          ))}
          {!skills?.length && <div className="col-span-full rounded-[14px] border border-dashed border-line bg-paper py-12 text-center text-xs text-ink-muted">{t("暂无 Skill")}</div>}
        </div>
      )}

      {tab === "projects" && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects?.map((p: any) => (
            <div key={p.id} className="panel" style={{ padding: 20 }}>
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 800 }}>{p.title}</div>
                <StatusBadge status={p.status} />
              </div>
              <p style={{ marginTop: 6, fontSize: 11, lineHeight: 1.55, color: "var(--ink-muted)" }}>{p.description || t("暂无描述")}</p>
              <div style={{ marginTop: 14 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontFamily: "var(--mono)", fontSize: 9.5, color: "var(--ink-muted)" }}>
                  <span>{t("Issue {done}/{total} 完成", { done: p.done_issue_count ?? 0, total: p.issue_count ?? 0 })}</span>
                  <span>{formatPercent(p.completion_rate ?? 0, 0)}</span>
                </div>
                <div className="dir-progress">
                  <b style={{ width: `${Math.min(100, (p.completion_rate ?? 0) * 100)}%` }} />
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingTop: 11, borderTop: "1px solid var(--line-soft)", fontFamily: "var(--mono)", fontSize: 9, color: "var(--ink-faint)" }}>
                <span>{t("优先级 {priority}", { priority: p.priority })}</span>
                <span>{t("更新于 {time}", { time: relativeTime(p.updated_at) })}</span>
              </div>
            </div>
          ))}
          {!projects?.length && <div className="col-span-full rounded-[14px] border border-dashed border-line bg-paper py-12 text-center text-xs text-ink-muted">{t("暂无项目")}</div>}
        </div>
      )}

      {tab === "runtimes" && (
        <div className="panel" style={{ overflow: "hidden" }}>
          <div style={{ padding: "0 12px 12px" }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Runtime</TableHead>
                  <TableHead>{t("状态")}</TableHead>
                  <TableHead>{t("Provider / 模式")}</TableHead>
                  <TableHead>{t("设备")}</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>{t("最后心跳")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {runtimes?.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-bold">{r.custom_name || r.name}</TableCell>
                    <TableCell><StatusBadge status={r.status} /></TableCell>
                    <TableCell className="font-mono text-[10.5px] text-ink-muted">{r.provider} / {r.runtime_mode}</TableCell>
                    <TableCell className="max-w-xs truncate text-[11px] text-ink-muted">{r.device_info || "-"}</TableCell>
                    <TableCell className="text-[11px] text-ink-muted">{r.owner_name ?? "-"}</TableCell>
                    <TableCell className="font-mono text-[10px] text-ink-muted">{relativeTime(r.last_seen_at)}</TableCell>
                  </TableRow>
                ))}
                {!runtimes?.length && <TableRow><TableCell colSpan={6} className="py-10 text-center text-xs text-ink-muted">{t("暂无 Runtime")}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {tab === "issues" && (
        <div className="panel" style={{ overflow: "hidden" }}>
          <div style={{ padding: "0 12px 12px" }}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("编号")}</TableHead>
                  <TableHead>{t("标题")}</TableHead>
                  <TableHead>{t("状态")}</TableHead>
                  <TableHead>{t("优先级")}</TableHead>
                  <TableHead>{t("项目")}</TableHead>
                  <TableHead>{t("更新时间")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {issues?.map((i: any) => (
                  <TableRow key={i.id}>
                    <TableCell className="font-mono text-[10.5px] font-semibold text-ink-faint">#{i.number}</TableCell>
                    <TableCell className="max-w-md truncate font-semibold">{i.title}</TableCell>
                    <TableCell><StatusBadge status={i.status} /></TableCell>
                    <TableCell className="text-[11px] text-ink-muted">{i.priority}</TableCell>
                    <TableCell className="text-[11px] text-ink-muted">{i.project_name ?? "-"}</TableCell>
                    <TableCell className="font-mono text-[10px] text-ink-muted">{relativeTime(i.updated_at)}</TableCell>
                  </TableRow>
                ))}
                {!issues?.length && <TableRow><TableCell colSpan={6} className="py-10 text-center text-xs text-ink-muted">{t("暂无 Issue")}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      <NoteStrip lead={t("说明")} items={[t("用量统一取 task_usage 任务级账本。")]} />
      <PageFoot left="ATLAS / WORKSPACE" />
    </div>
  );
}
