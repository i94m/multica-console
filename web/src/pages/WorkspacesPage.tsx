import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatNumber, formatPercent, formatTokens, formatUSD, relativeTime, formatDate } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { TONE_CLASS, toneFor } from "@/lib/tone";

export default function WorkspacesPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/workspaces");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const items = data?.items ?? [];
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
        suffix={`${items.length} 个工作区`}
        title="工作区"
        description="查看每个工作区的成员、Agent、Skill、项目、Issue 完成度与近 30 天用量。"
        actions={
          <Button variant="secondary" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />

      <Ribbon>
        <RibbonCell
          label="工作区"
          tone="cobalt"
          value={formatNumber(items.length)}
          sub={<>全部活跃 · <b>{formatNumber(sum("member_count"))}</b> 个成员席位</>}
        />
        <RibbonCell
          label="活跃 AGENT"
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
        <RibbonCell label="SKILL" tone="violet" value={formatNumber(totalSkills)} sub="工作区共享技能库" />
        <RibbonCell
          label="ISSUE 完成度"
          tone="amber"
          value={totalIssues ? (issueRate * 100).toFixed(1) : "-"}
          unit={totalIssues ? "%" : undefined}
          meter={issueRate}
          sub={<>已完成 <b>{formatNumber(totalDone)}</b> / {formatNumber(totalIssues)} · 待推进 <b>{formatNumber(Math.max(0, totalIssues - totalDone))}</b></>}
        />
      </Ribbon>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="dir-head">
          <span>工作区</span>
          <span>ISSUE 完成度</span>
          <span>30 天 TOKEN</span>
          <span>30 天任务</span>
          <span>规模</span>
          <span>RUNTIME</span>
          <span />
        </div>
        {items.map((w: any) => {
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
                    <span>创建于 {formatDate(w.created_at)}</span>
                  </div>
                  <div className="dir-desc">{w.description || `${w.member_count} 名成员 · ${w.project_count} 个项目`}</div>
                </div>
              </div>
              <div className="dir-metric">
                <div className="k">Issue 完成度</div>
                <div className="v">
                  {total ? formatPercent(rate, 1) : "-"} <small>{formatNumber(done)} / {formatNumber(total)}</small>
                </div>
                <div className="dir-progress"><b style={{ width: `${Math.min(100, rate * 100)}%` }} /></div>
                <div className="s">已完成 {formatNumber(done)} · 进行中 / 待推进 {formatNumber(Math.max(0, total - done))}</div>
              </div>
              <div className="dir-metric">
                <div className="k">Token 用量</div>
                <div className="v">{formatTokens(w.tokens_30d)}</div>
                <div className="s">成本 {formatUSD(w.cost_usd_30d)} · 成功率 {formatPercent(w.success_rate_30d ?? 0, 1)}</div>
              </div>
              <div className="dir-metric">
                <div className="k">30 天任务</div>
                <div className="v">{formatNumber(w.tasks_30d)} <small>次</small></div>
                <div className="s">评论 {formatNumber(w.comments_30d)} · 文档 {formatNumber(w.docs_30d)}</div>
              </div>
              <div className="dir-mini-stats">
                <span><i>成员</i><b>{formatNumber(w.member_count)}</b></span>
                <span><i>Agent</i><b>{formatNumber(w.agent_count)}</b></span>
                <span><i>Skill</i><b>{formatNumber(w.skill_count)}</b></span>
                <span><i>项目</i><b>{formatNumber(w.project_count)}</b></span>
              </div>
              <div className="dir-metric">
                <div className="v" style={{ fontSize: 12 }}>
                  <span className="runtime-inline">
                    <i style={{ background: w.runtime_online_count > 0 ? "#0FA968" : "rgba(18,19,24,.22)" }} />
                    {w.runtime_online_count} / {w.runtime_count} 在线
                  </span>
                </div>
                <div className="s">最近任务 {w.last_task_at ? relativeTime(w.last_task_at) : "暂无"}</div>
              </div>
              <div className="dir-arrow">
                <ArrowRight />
              </div>
            </Link>
          );
        })}
        {!items.length && (
          <div className="m-4 rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">暂无工作区</div>
        )}
      </section>

      <NoteStrip
        lead="说明"
        items={[
          "工作区列表为只读目录：成员、Agent、Skill、项目与用量均由只读视图汇总。",
          "完整指标与趋势请进入工作区详情。",
        ]}
      />
      <PageFoot left="ATLAS / DIRECTORY · 工作区 · 用户 · Agent · Skill · Runtime 复用同一目录范式" right="READ ONLY" />
    </div>
  );
}
