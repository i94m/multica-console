import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatNumber, formatPercent, formatTokens, formatUSD, relativeTime, formatDate } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { RefreshButton } from "@/components/RefreshButton";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { SortableHeader } from "@/components/SortableHeader";
import { useSort, useSorted } from "@/lib/sort";
import { TONE_CLASS, toneFor } from "@/lib/tone";
import { useI18n } from "@/i18n";

const WORKSPACE_SORT_GETTERS = {
  name: (w: any) => w.name,
  issue_rate: (w: any) => {
    const total = w.issues_total ?? w.issue_count ?? 0;
    const done = w.issues_done ?? 0;
    return w.issues_done_rate ?? (total ? done / total : 0);
  },
  tokens_30d: (w: any) => w.tokens_30d ?? 0,
  tasks_30d: (w: any) => w.tasks_30d ?? 0,
  member_count: (w: any) => w.member_count ?? 0,
  runtime_online_count: (w: any) => w.runtime_online_count ?? 0,
};

export default function WorkspacesPage() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useFetch<any>("/api/workspaces");
  const { sort, toggleSort } = useSort("tokens_30d", "desc");
  const items = data?.items ?? [];
  const sortedItems = useSorted(items, sort, WORKSPACE_SORT_GETTERS);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const sum = (k: string) => items.reduce((acc: number, w: any) => acc + (Number(w[k]) || 0), 0);
  const totalAgents = sum("agent_count");
  const totalSkills = sum("skill_count");
  const totalIssues = sum("issue_count");
  const totalDone = sum("issues_done");
  const issueRate = totalIssues ? totalDone / totalIssues : 0;

  return (
    <div>
      <PageHeader
        index="04"
        eyebrow="WORKSPACES"
        suffix={t("{count} 个工作区", { count: formatNumber(items.length) })}
        title={t("工作区")}
        description={t("查看每个工作区的成员、Agent、Skill、项目、Issue 完成度与近 30 天用量。")}
        actions={
          <RefreshButton loading={loading} error={error} onRefresh={reload} />
        }
      />

      <Ribbon>
        <RibbonCell
          label={t("工作区")}
          tone="cobalt"
          value={formatNumber(items.length)}
          sub={<>{t("全部活跃")} · <b>{formatNumber(sum("member_count"))}</b> {t("个成员席位")}</>}
        />
        <RibbonCell
          label={t("活跃 AGENT")}
          tone="teal"
          value={formatNumber(totalAgents)}
          sub={
            <>
              {items.slice(0, 2).map((w: any, i: number) => (
                <span key={w.id}>
                  {i > 0 ? " · " : ""}
                  {w.name} <b>{formatNumber(w.agent_count)}</b>
                </span>
              ))}
            </>
          }
        />
        <RibbonCell label={t("Skill")} tone="violet" value={formatNumber(totalSkills)} sub={t("工作区共享技能库")} />
        <RibbonCell
          label={t("ISSUE 完成度")}
          tone="amber"
          value={totalIssues ? (issueRate * 100).toFixed(1) : "-"}
          unit={totalIssues ? "%" : undefined}
          meter={issueRate}
          sub={<>{t("已完成")} <b>{formatNumber(totalDone)}</b> / {formatNumber(totalIssues)} · {t("待推进")} <b>{formatNumber(Math.max(0, totalIssues - totalDone))}</b></>}
        />
      </Ribbon>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="dir-head">
          <SortableHeader label={t("工作区")} sortKey="name" sort={sort} onToggle={toggleSort} defaultDir="asc" />
          <SortableHeader label={t("ISSUE 完成度")} sortKey="issue_rate" sort={sort} onToggle={toggleSort} defaultDir="desc" />
          <SortableHeader label={t("30 天 TOKEN")} sortKey="tokens_30d" sort={sort} onToggle={toggleSort} defaultDir="desc" />
          <SortableHeader label={t("30 天任务")} sortKey="tasks_30d" sort={sort} onToggle={toggleSort} defaultDir="desc" />
          <SortableHeader label={t("规模")} sortKey="member_count" sort={sort} onToggle={toggleSort} defaultDir="desc" />
          <SortableHeader label="RUNTIME" sortKey="runtime_online_count" sort={sort} onToggle={toggleSort} defaultDir="desc" />
          <span />
        </div>
        {sortedItems.map((w: any) => {
          const tone = toneFor(w.name);
          const total = w.issues_total ?? w.issue_count ?? 0;
          const done = w.issues_done ?? 0;
          const rate = w.issues_done_rate ?? (total ? done / total : 0);
          return (
            <Link key={w.id} to={`/workspaces/${w.id}`} className="dir-row">
              <div className="dir-id">
                <div className={`dir-tile ${TONE_CLASS[tone]}`}>{(w.name || "W").slice(0, 1).toUpperCase()}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="dir-name">{w.name}</div>
                  <div className="dir-meta">
                    <span>{w.slug}</span>
                    {w.issue_prefix && <span className="pill-tag">{w.issue_prefix}</span>}
                    <span>{t("创建于 {date}", { date: formatDate(w.created_at) })}</span>
                  </div>
                  <div className="dir-desc">{w.description || t("{members} 名成员 · {projects} 个项目", { members: formatNumber(w.member_count), projects: formatNumber(w.project_count) })}</div>
                </div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("Issue 完成度")}</div>
                <div className="v">
                  {total ? formatPercent(rate, 1) : "-"} <small>{formatNumber(done)} / {formatNumber(total)}</small>
                </div>
                <div className="dir-progress"><b style={{ width: `${Math.min(100, rate * 100)}%` }} /></div>
                <div className="s">{t("已完成 {done} · 进行中 / 待推进 {pending}", { done: formatNumber(done), pending: formatNumber(Math.max(0, total - done)) })}</div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("Token 用量")}</div>
                <div className="v">{formatTokens(w.tokens_30d)}</div>
                <div className="s">{t("成本 {cost} · 成功率 {rate}", { cost: formatUSD(w.cost_usd_30d), rate: formatPercent(w.success_rate_30d ?? 0, 1) })}</div>
              </div>
              <div className="dir-metric">
                <div className="k">{t("30 天任务")}</div>
                <div className="v">{formatNumber(w.tasks_30d)} <small>{t("次")}</small></div>
                <div className="s">{t("评论 {comments} · 文档 {docs}", { comments: formatNumber(w.comments_30d), docs: formatNumber(w.docs_30d) })}</div>
              </div>
              <div className="dir-mini-stats">
                <span><i>{t("成员")}</i><b>{formatNumber(w.member_count)}</b></span>
                <span><i>{t("Agent")}</i><b>{formatNumber(w.agent_count)}</b></span>
                <span><i>{t("Skill")}</i><b>{formatNumber(w.skill_count)}</b></span>
                <span><i>{t("项目")}</i><b>{formatNumber(w.project_count)}</b></span>
              </div>
              <div className="dir-metric">
                <div className="v" style={{ fontSize: 12 }}>
                  <span className="runtime-inline">
                    <i style={{ background: w.runtime_online_count > 0 ? "var(--status-online)" : "var(--neutral-mark)" }} />
                    {t("{online} / {total} 在线", { online: w.runtime_online_count, total: w.runtime_count })}
                  </span>
                </div>
                <div className="s">{t("最近任务 {time}", { time: w.last_task_at ? relativeTime(w.last_task_at) : t("暂无") })}</div>
              </div>
              <div className="dir-arrow">
                <ArrowRight />
              </div>
            </Link>
          );
        })}
        {!sortedItems.length && (
          <div className="m-4 rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">{t("暂无工作区")}</div>
        )}
      </section>

      <NoteStrip
        lead={t("说明")}
        items={[
          t("完整指标与趋势请进入工作区详情。"),
        ]}
      />
      <PageFoot left={t("ATLAS / DIRECTORY · 工作区 · 用户 · Agent · Skill · Runtime 复用同一目录范式")} />
    </div>
  );
}
