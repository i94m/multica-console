import { Link } from "react-router-dom";
import { ArrowUpRight, Bot, Clock3, FolderKanban, ListTodo, RefreshCw, Sparkles, Users } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";

const accents = [
  { bg: "from-brand-100 via-white to-teal-50", orb: "bg-brand-300/40", chip: "text-brand-700 bg-brand-50" },
  { bg: "from-amber-100 via-white to-rose-50", orb: "bg-orange-300/40", chip: "text-orange-700 bg-orange-50" },
  { bg: "from-emerald-100 via-white to-sky-50", orb: "bg-teal-300/40", chip: "text-teal-700 bg-teal-50" },
  { bg: "from-violet-100 via-white to-fuchsia-50", orb: "bg-violet-300/40", chip: "text-violet-700 bg-violet-50" },
];

export default function WorkspacesPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/workspaces");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const items = data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspaces"
        title="工作区"
        description="查看每个工作区的成员、Agent、Skill、项目与近 30 天用量。"
        actions={
          <Button variant="secondary" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />

      <div className="grid gap-5 lg:grid-cols-2">
        {items.map((w: any, idx: number) => {
          const a = accents[idx % accents.length];
          return (
            <Link
              key={w.id}
              to={`/workspaces/${w.id}`}
              className="group relative block animate-fade-up overflow-hidden rounded-[32px] border border-black/[0.06] bg-white shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
              style={{ animationDelay: `${idx * 60}ms` }}
            >
              <div className={`relative overflow-hidden bg-gradient-to-br ${a.bg} px-6 pb-5 pt-6`}>
                <div className={`pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full ${a.orb} blur-3xl`} />
                <div className="relative flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`inline-flex h-7 min-w-7 items-center justify-center rounded-full px-2 text-[10px] font-extrabold tabular-nums ${a.chip}`}>
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span className="font-mono text-[11px] font-semibold text-ink-muted">{w.slug}</span>
                      {w.issue_prefix && (
                        <span className="rounded-full bg-white/70 px-2 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">{w.issue_prefix}</span>
                      )}
                    </div>
                    <h2 className="mt-3 font-display text-[26px] font-extrabold leading-tight tracking-[-0.035em] text-ink">
                      {w.name}
                    </h2>
                    {w.description ? (
                      <p className="mt-1.5 line-clamp-2 max-w-lg text-xs leading-relaxed text-ink-muted">{w.description}</p>
                    ) : (
                      <p className="mt-1.5 text-xs text-ink-faint">暂无描述</p>
                    )}
                  </div>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/80 text-ink shadow-sm transition-transform duration-300 group-hover:rotate-45 group-hover:bg-brand-500 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" />
                  </div>
                </div>
              </div>

              <div className="p-6 pt-5">
                <div className="grid grid-cols-4 gap-2.5">
                  {[
                    { label: "成员", value: w.member_count, icon: <Users className="h-3.5 w-3.5" />, sub: w.active_users_30d != null ? `30天活跃 ${w.active_users_30d}` : "" },
                    { label: "Agent", value: w.agent_count, icon: <Bot className="h-3.5 w-3.5" />, sub: "" },
                    { label: "Skill", value: w.skill_count, icon: <Sparkles className="h-3.5 w-3.5" />, sub: "" },
                    { label: "Issue", value: w.issue_count, icon: <ListTodo className="h-3.5 w-3.5" />, sub: w.issue_count ? `完成 ${w.issues_done ?? 0} · ${formatPercent(w.issues_done_rate ?? 0, 0)}` : "" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-2xl bg-black/[0.025] p-3 transition-colors group-hover:bg-black/[0.035]">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint">
                        {s.icon}
                        {s.label}
                      </div>
                      <div className="mt-1.5 font-display text-xl font-extrabold tracking-[-0.03em]">{formatNumber(s.value)}</div>
                      {s.sub && <div className="mt-0.5 truncate text-[10px] font-medium text-ink-muted">{s.sub}</div>}
                    </div>
                  ))}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-black/[0.05] pt-4 text-[11px] font-medium text-ink-muted">
                  <span className="flex items-center gap-1.5">
                    <FolderKanban className="h-3.5 w-3.5" /> {w.project_count} 个项目
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${w.runtime_online_count > 0 ? "bg-emerald-500" : "bg-ink-faint"}`} />
                    </span>
                    Runtime {w.runtime_online_count}/{w.runtime_count}
                  </span>
                  <span>30 天任务 <b className="font-bold text-ink">{formatNumber(w.tasks_30d)}</b> · 成功率 {formatPercent(w.success_rate_30d ?? 0, 1)}</span>
                  <span>30 天 Token <b className="font-bold text-ink">{formatTokens(w.tokens_30d)}</b></span>
                  <span>约 {formatUSD(w.cost_usd_30d)}</span>
                  <span>评论 {formatNumber(w.comments_30d)} · 文档 {formatNumber(w.docs_30d)}</span>
                  <span className="ml-auto flex items-center gap-1 text-ink-faint">
                    <Clock3 className="h-3 w-3" />
                    {w.last_task_at ? relativeTime(w.last_task_at) : "暂无任务"}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {!items.length && (
        <div className="rounded-[32px] border border-dashed border-black/10 bg-white/50 py-16 text-center text-sm text-ink-muted">暂无工作区</div>
      )}
    </div>
  );
}
