import { Link, useParams } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatDateTime, formatDuration, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { RefreshButton } from "@/components/RefreshButton";
import { StatusBadge, ClientTypeBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { useI18n } from "@/i18n";

export default function UserDetailPage() {
  const { t } = useI18n();
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/users/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { user: u, workspaces, activity, tasks, task_stats_30d, contributions } = data;
  const contrib = contributions ?? {};
  const totalDone = (task_stats_30d?.completed ?? 0) + (task_stats_30d?.failed ?? 0) + (task_stats_30d?.cancelled ?? 0);
  const rate = totalDone ? (task_stats_30d.completed ?? 0) / totalDone : 0;

  return (
    <div>
      <Breadcrumb items={[{ label: t("用户"), to: "/users" }, { label: u.name }]} />

      <section className="masthead animate-fade-up">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16, minWidth: 0 }}>
          <Avatar name={u.name} size="xl" />
          <div style={{ minWidth: 0 }}>
            <div className="eyebrow">
              <span className="idx">05</span>
              <span className="sep">/</span>
              <span>USER</span>
              <span className="sep">·</span>
              <span>{u.id.slice(0, 8)}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <h1 style={{ marginTop: 8 }}>{u.name}</h1>
              {u.deleted_at ? <StatusBadge status="archived" label={t("已删除")} /> : <StatusBadge status="online" label={t("正常")} />}
            </div>
            <p>{u.email}</p>
            <div className="chips" style={{ marginTop: 10 }}>
              <span>{t("注册于")} <em>{formatDate(u.created_at)}</em></span>
              {u.onboarded_at && <span>{t("完成引导")} <em>{formatDate(u.onboarded_at)}</em></span>}
              {u.timezone && <span>TZ <em>{u.timezone}</em></span>}
              {u.language && <span>{t("语言")} <em>{u.language}</em></span>}
              <span>{t("最近活跃")} <em>{u.last_active_at ? relativeTime(u.last_active_at) : "-"}</em></span>
            </div>
          </div>
        </div>
        <div className="actions">
          <RefreshButton loading={loading} error={error} onRefresh={reload} />
        </div>
      </section>

      <Ribbon>
        <RibbonCell
          label={t("30 天发起任务")}
          tone="cobalt"
          value={formatNumber(task_stats_30d.total)}
          sub={<>{t("成功")} <b>{task_stats_30d.completed}</b> · {t("失败")} <b>{task_stats_30d.failed}</b> · {t("取消")} <b>{task_stats_30d.cancelled}</b></>}
        />
        <RibbonCell
          label={t("任务成功率")}
          tone="teal"
          value={totalDone ? (rate * 100).toFixed(1) : "-"}
          unit={totalDone ? "%" : undefined}
          meter={rate}
          sub={<>{t("近 30 天完成")} <b>{task_stats_30d.completed}</b></>}
        />
        <RibbonCell
          label={t("最近客户端")}
          tone="violet"
          value={u.last_client_version ?? "-"}
          sub={`${u.last_client_type ?? "-"} · ${u.last_os ?? "-"}`}
        />
        <RibbonCell
          label={t("所属工作区")}
          tone="amber"
          value={formatNumber(workspaces.length)}
          sub={workspaces.map((w: any) => w.workspace_name).join(" / ") || t("暂无")}
        />
      </Ribbon>

      <Ribbon style={{ marginTop: 16 }}>
        <RibbonCell
          label={t("30 天 Token 用量")}
          tone="cobalt"
          value={formatTokens(contrib.tokens_30d)}
          sub={<>{t("估算成本")} <b>{formatUSD(contrib.cost_usd_30d)}</b>{contrib.unpriced_tokens_30d > 0 ? t(" · 含未定价") : ""}</>}
        />
        <RibbonCell label={t("评论互动")} tone="teal" value={formatNumber(contrib.comments_30d)} sub={<>{t("平台操作")} <b>{formatNumber(contrib.actions_30d)}</b>{t(" 次")}</>} />
        <RibbonCell label={t("创建 Issue")} tone="violet" value={formatNumber(contrib.issues_created_30d)} sub={<>{t("沉淀文档")} <b>{formatNumber(contrib.docs_30d)}</b>{t(" 篇")}</>} />
        <RibbonCell
          label={t("对话会话")}
          tone="amber"
          value={formatNumber(contrib.chat_sessions_30d)}
          sub={<>{t("任务成功率")} <b>{formatPercent(contrib.success_rate_30d ?? 0, 1)}</b></>}
        />
      </Ribbon>

      <section className="row">
        <div className="panel col-8" style={{ overflow: "hidden" }}>
          <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
            <div>
              <div className="panel-title">{t("最近发起任务")}</div>
              <div className="panel-sub">{t("最近 20 条任务")}</div>
            </div>
            <span className="tag mono">{t("{count} 条", { count: tasks?.length ?? 0 })}</span>
          </div>
          <div style={{ padding: "0 24px 8px", maxHeight: 640, overflow: "auto" }} className="scrollbar-thin">
            {tasks?.map((task: any) => (
              <div
                key={task.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "11px 0",
                  borderTop: "1px solid var(--line-soft)",
                }}
              >
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Link to={`/agents/${task.agent_id}`} className="link-quiet" style={{ fontSize: 12, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {task.agent_name}
                    </Link>
                    <StatusBadge status={task.status} />
                  </div>
                  <div style={{ marginTop: 4, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, fontSize: 10.5, color: "var(--ink-muted)" }}>
                    <span>{task.workspace_name}</span>
                    <span style={{ maxWidth: 320, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {task.trigger_summary || task.failure_reason || "—"}
                    </span>
                  </div>
                </div>
                <div style={{ flexShrink: 0, textAlign: "right" }}>
                  <div className="font-mono" style={{ fontSize: 10.5, fontWeight: 600, color: "var(--ink-soft)" }}>{formatDuration(task.duration_seconds)}</div>
                  <div style={{ marginTop: 2, fontSize: 9.5, color: "var(--ink-faint)" }}>{relativeTime(task.created_at)}</div>
                </div>
              </div>
            ))}
            {!tasks?.length && <p style={{ padding: "32px 0", textAlign: "center", fontSize: 11, color: "var(--ink-muted)" }}>{t("暂无任务")}</p>}
          </div>
        </div>

        <div className="col-4" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="panel panel-pad">
            <div className="panel-head" style={{ marginBottom: 10 }}>
              <div className="panel-title">{t("工作区成员关系")}</div>
            </div>
            <div>
              {workspaces.map((w: any) => (
                <Link
                  key={w.workspace_id}
                  to={`/workspaces/${w.workspace_id}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 0",
                    borderTop: "1px solid var(--line-soft)",
                    color: "inherit",
                    textDecoration: "none",
                  }}
                >
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700 }}>{w.workspace_name}</div>
                    <div style={{ marginTop: 2, fontFamily: "var(--mono)", fontSize: 8.5, color: "var(--ink-faint)" }}>{t("加入于 {date}", { date: formatDate(w.created_at) })}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <StatusBadge status={w.role} />
                    <ArrowRight className="h-3 w-3 text-ink-faint" />
                  </div>
                </Link>
              ))}
              {!workspaces.length && <p style={{ padding: "16px 0", textAlign: "center", fontSize: 11, color: "var(--ink-muted)" }}>{t("暂无工作区")}</p>}
            </div>
            <div className="sys-list" style={{ marginTop: 8, borderTop: "1px solid var(--line-soft)", paddingTop: 6 }}>
              <div className="sys-row">
                <span>{t("用户 ID")}</span>
                <b style={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>{u.id}</b>
              </div>
              <div className="sys-row">
                <span>{t("最近心跳 Runtime")}</span>
                <b>{u.last_runtime_count ?? "-"}</b>
              </div>
              <div className="sys-row">
                <span>{t("最近活跃")}</span>
                <b>{u.last_active_at ? formatDateTime(u.last_active_at) : "-"}</b>
              </div>
            </div>
          </div>

          <div className="panel panel-pad" style={{ flex: 1 }}>
            <div className="panel-head" style={{ marginBottom: 10 }}>
              <div className="panel-title">{t("客户端活跃")}</div>
              <span className="tag mono">{t("{count} 条", { count: activity?.length ?? 0 })}</span>
            </div>
            <div style={{ maxHeight: 300, overflow: "auto" }} className="scrollbar-thin">
              {activity?.slice(0, 20).map((a: any, i: number) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "9px 0",
                    borderTop: "1px solid var(--line-soft)",
                    fontSize: 11,
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span className="font-mono" style={{ fontSize: 10, fontWeight: 600 }}>{a.activity_date}</span>
                      <ClientTypeBadge type={a.client_type} />
                    </div>
                    <div style={{ marginTop: 3, fontSize: 9.5, color: "var(--ink-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {a.client_version} · {a.os}{a.workspace_name ? ` · ${a.workspace_name}` : ""}
                    </div>
                  </div>
                  <div style={{ flexShrink: 0, textAlign: "right", fontSize: 9.5, color: "var(--ink-faint)" }}>
                    <div>{relativeTime(a.last_active_at)}</div>
                    {a.runtime_count != null && <div style={{ marginTop: 2 }}>Runtime {a.runtime_count}</div>}
                  </div>
                </div>
              ))}
              {!activity?.length && <p style={{ padding: "24px 0", textAlign: "center", fontSize: 11, color: "var(--ink-muted)" }}>{t("暂无活跃记录")}</p>}
            </div>
          </div>
        </div>
      </section>

      <NoteStrip lead={t("说明")} items={[t("Token 按任务发起人归因。")]} />
      <PageFoot left="ATLAS / USER" />
    </div>
  );
}
