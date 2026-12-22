import { Link, useParams } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { fillDailySeries, formatCompact, formatDate, formatDuration, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime, splitCompact } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { RefreshButton } from "@/components/RefreshButton";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { ChartTooltip, axisTick } from "@/components/charts";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n } from "@/i18n";

export default function AgentDetailPage() {
  const { id } = useParams();
  const { t } = useI18n();
  const { data, loading, error, reload } = useFetch<any>(`/api/agents/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { agent: a, stats, contributions, usage_totals, usage_series, usage_by_model, skills, recent_tasks } = data;
  const contrib = contributions ?? {};
  const series = fillDailySeries(usage_series, 30, () => ({ date: "", total_tokens: 0 }));
  const totalSplit = splitCompact(usage_totals.total_tokens);
  const totalDone = (stats.completed_30d ?? 0) + (stats.failed_30d ?? 0) + (stats.cancelled_30d ?? 0);

  return (
    <div>
      <Breadcrumb items={[{ label: t("Agent"), to: "/agents" }, { label: a.name }]} />

      <section className="masthead animate-fade-up">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16, minWidth: 0 }}>
          <Avatar name={a.name} size="xl" status={a.archived_at ? "offline" : a.status === "working" ? "working" : "idle"} />
          <div style={{ minWidth: 0 }}>
            <div className="eyebrow">
              <span className="idx">06</span>
              <span className="sep">/</span>
              <span>AGENT</span>
              <span className="sep">·</span>
              <span>{a.runtime_mode}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <h1 style={{ marginTop: 8 }}>{a.name}</h1>
              <StatusBadge status={a.archived_at ? "archived" : a.status} />
              {a.visibility === "private" && <Badge variant="outline">{t("私有")}</Badge>}
            </div>
            <div className="chips" style={{ marginTop: 10 }}>
              <span>
                {t("工作区")} <Link to={`/workspaces/${a.workspace_id}`} className="link-quiet"><em>{a.workspace_name}</em></Link>
              </span>
              <span>Owner <em>{a.owner_name ?? "-"}</em></span>
              <span>{t("创建于")} <em>{formatDate(a.created_at)}</em></span>
              <span>{t("更新于")} <em>{relativeTime(a.updated_at)}</em></span>
            </div>
            {a.description && <p>{a.description}</p>}
          </div>
        </div>
        <div className="actions">
          <RefreshButton loading={loading} error={error} onRefresh={reload} />
        </div>
      </section>

      <Ribbon>
        <RibbonCell
          label={t("30 天任务")}
          tone="cobalt"
          value={formatNumber(stats.tasks_30d)}
          sub={<>{t("成功")} <b>{stats.completed_30d}</b> · {t("失败")} <b>{stats.failed_30d}</b> · {t("取消")} <b>{stats.cancelled_30d}</b></>}
        />
        <RibbonCell
          label={t("成功率")}
          tone="teal"
          value={stats.tasks_30d ? (stats.success_rate * 100).toFixed(1) : "-"}
          unit={stats.tasks_30d ? "%" : undefined}
          meter={totalDone ? stats.success_rate : 0}
          sub={<>{t("平均耗时")} <b>{formatDuration(stats.avg_duration_seconds)}</b></>}
        />
        <RibbonCell
          label={t("30 天 TOKEN")}
          tone="violet"
          value={totalSplit.num}
          unit={totalSplit.unit}
          sub={<>{t("输入")} <b>{formatTokens(usage_totals.input_tokens)}</b> · {t("输出")} <b>{formatTokens(usage_totals.output_tokens)}</b></>}
        />
        <RibbonCell
          label={t("30 天估算成本")}
          tone="amber"
          value={formatUSD(usage_totals.cost_usd)}
          sub={usage_totals.unpriced_tokens > 0 ? <>{t("含未定价")} <b>{formatTokens(usage_totals.unpriced_tokens)}</b> Token</> : t("按上报 / 价目估算")}
        />
      </Ribbon>

      <section className="row">
        <div className="panel panel-pad col-8">
          <div className="panel-head" style={{ marginBottom: 8 }}>
            <div>
              <div className="panel-title">{t("近 30 天 Token 趋势")}</div>
              <div className="panel-sub">{t("该 Agent 每日 Token 用量")}</div>
            </div>
            <span className="tag cobalt mono">{formatTokens(usage_totals.total_tokens)}</span>
          </div>
          <div style={{ height: 230 }}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ left: 0, right: 6, top: 8, bottom: 0 }}>
                <defs>
                  <linearGradient id="agentTok" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--cobalt)" stopOpacity={0.16} />
                    <stop offset="100%" stopColor="var(--cobalt)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 5" stroke="var(--line)" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={30} />
                <YAxis tickFormatter={(v) => formatCompact(v)} tick={axisTick} axisLine={false} tickLine={false} width={44} />
                <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} cursor={{ stroke: "var(--chart-cursor)", strokeDasharray: "3 4" }} />
                <Area type="monotone" dataKey="total_tokens" name={t("总 Token")} stroke="var(--cobalt)" strokeWidth={2} fill="url(#agentTok)" dot={false} activeDot={{ r: 4, fill: "var(--surface)", stroke: "var(--cobalt)", strokeWidth: 2 }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel panel-pad col-4">
          <div className="panel-head" style={{ marginBottom: 8 }}>
            <div className="panel-title">{t("配置信息")}</div>
            <span className="tag mono">{a.runtime_mode}</span>
          </div>
          <div className="sys-list">
            {[
              [t("模型"), a.model ?? "-", true],
              ["Thinking", a.thinking_level ?? "-"],
              [t("绑定 Runtime"), `${a.runtime_name ?? t("未绑定")}${a.runtime_status ? ` · ${a.runtime_status}` : ""}`],
              ["Provider", a.runtime_provider ?? "-"],
              [t("权限模式"), a.permission_mode],
              [t("最近任务"), stats.last_task_at ? relativeTime(stats.last_task_at) : "-"],
            ].map(([k, v, mono]) => (
              <div key={String(k)} className="sys-row">
                <span className="shrink-0">{k}</span>
                <b className={mono ? "max-w-[180px] truncate" : "max-w-[180px] truncate"} style={mono ? { fontFamily: "var(--mono)" } : undefined}>{v}</b>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: 11, color: "var(--ink-muted)" }}>
              <span>{t("任务成功率")}</span>
              <span className="font-mono font-semibold text-ink">{stats.tasks_30d ? formatPercent(stats.success_rate, 1) : "-"}</span>
            </div>
            <div className="dir-progress"><b style={{ width: `${Math.min(100, (stats.success_rate || 0) * 100)}%` }} /></div>
          </div>
          <div className="stat-foot" style={{ gridTemplateColumns: "repeat(3,1fr)", marginTop: 14, paddingTop: 12 }}>
            <div>
              <div className="k">{t("负责 Issue")}</div>
              <div className="v" style={{ fontSize: 15 }}>{a.done_issue_count ?? 0}/{a.assigned_issue_count ?? 0}</div>
            </div>
            <div>
              <div className="k">{t("30 天评论")}</div>
              <div className="v" style={{ fontSize: 15 }}>{formatNumber(contrib.comments_30d ?? 0)}</div>
            </div>
            <div>
              <div className="k">{t("平台动作")}</div>
              <div className="v" style={{ fontSize: 15 }}>{formatNumber(contrib.actions_30d ?? 0)}</div>
            </div>
          </div>
        </div>
      </section>

      <section className="row">
        <div className="panel col-6" style={{ overflow: "hidden" }}>
          <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
            <div>
              <div className="panel-title">{t("绑定的 Skill")}</div>
              <div className="panel-sub">{t("{count} 个", { count: skills?.length ?? 0 })}</div>
            </div>
            <span className="tag mono">{t("{count} SKILLS", { count: skills?.length ?? 0 })}</span>
          </div>
          <div style={{ padding: "0 24px 12px" }}>
            {skills?.map((s: any, i: number) => (
              <Link
                key={s.id}
                to={`/skills/${s.id}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  padding: "10px 0",
                  borderTop: i === 0 ? 0 : "1px solid var(--line-soft)",
                  color: "inherit",
                  textDecoration: "none",
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 750 }}>{s.name}</div>
                  <div style={{ marginTop: 3, fontSize: 10.5, color: "var(--ink-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {s.description || t("暂无描述")}
                  </div>
                </div>
                <Badge variant={s.enabled ? "success" : "secondary"}>{s.enabled ? t("已启用") : t("已禁用")}</Badge>
              </Link>
            ))}
            {!skills?.length && <p style={{ padding: "28px 0", textAlign: "center", fontSize: 11, color: "var(--ink-muted)" }}>{t("未绑定 Skill")}</p>}
          </div>
        </div>

        <div className="panel col-6" style={{ overflow: "hidden" }}>
          <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
            <div>
              <div className="panel-title">{t("模型用量明细")}</div>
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
                {usage_by_model?.map((m: any) => (
                  <TableRow key={`${m.id}-${m.name}`}>
                    <TableCell>
                      <div className="font-mono text-[11px] font-bold text-ink">{m.name}</div>
                      <div className="mt-0.5 text-[9.5px] text-ink-faint">{m.id}</div>
                    </TableCell>
                    <TableCell className="text-right font-mono font-semibold tabular-nums">{formatTokens(m.total_tokens)}</TableCell>
                    <TableCell className="text-right font-mono tabular-nums">{formatUSD(m.cost_usd)}</TableCell>
                  </TableRow>
                ))}
                {!usage_by_model?.length && <TableRow><TableCell colSpan={3} className="py-8 text-center text-xs text-ink-muted">{t("暂无用量")}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      <section className="row">
        <div className="panel col-12" style={{ overflow: "hidden" }}>
          <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
            <div>
              <div className="panel-title">{t("最近任务")}</div>
              <div className="panel-sub">{t("最近 25 条")}</div>
            </div>
            <span className="tag mono">{t("{count} 条", { count: recent_tasks?.length ?? 0 })}</span>
          </div>
          <div style={{ padding: "0 12px 12px", maxHeight: 560, overflow: "auto" }} className="scrollbar-thin">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("状态")}</TableHead>
                  <TableHead>{t("触发摘要")}</TableHead>
                  <TableHead>{t("失败原因")}</TableHead>
                  <TableHead className="text-right">{t("耗时")}</TableHead>
                  <TableHead>{t("创建时间")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent_tasks?.map((task: any) => (
                  <TableRow key={task.id}>
                    <TableCell><StatusBadge status={task.status} /></TableCell>
                    <TableCell className="max-w-[300px] truncate text-[11px] text-ink-soft">{task.trigger_summary ?? "-"}</TableCell>
                    <TableCell className="max-w-[220px] truncate font-mono text-[10px] text-danger" title={task.failure_reason ?? ""}>{task.failure_reason ?? "-"}</TableCell>
                    <TableCell className="text-right font-mono text-[10.5px] tabular-nums text-ink-muted">{formatDuration(task.duration_seconds)}</TableCell>
                    <TableCell className="font-mono text-[10px] text-ink-muted">{relativeTime(task.created_at)}</TableCell>
                  </TableRow>
                ))}
                {!recent_tasks?.length && <TableRow><TableCell colSpan={5} className="py-10 text-center text-xs text-ink-muted">{t("暂无任务")}</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        </div>
      </section>

      <NoteStrip lead={t("说明")} items={[t("Agent 用量与成功率按近 30 天任务级账本统计。")]} />
      <PageFoot left="ATLAS / AGENT" />
    </div>
  );
}
