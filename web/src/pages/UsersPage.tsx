import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowUpRight, Clock3, MessageSquare, MonitorSmartphone, RefreshCw, Search, UserRound } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ClientTypeBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";

export default function UsersPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/users");
  const [search, setSearch] = useState("");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const items = (data?.items ?? []).filter((u: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return u.name?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s);
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="用户"
        description="实例内的全部用户、工作区成员关系与活跃情况（只读）。"
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input className="w-56 pl-9" placeholder="搜索姓名或邮箱" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button variant="secondary" size="icon" onClick={reload} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </>
        }
      />

      <div className="grid gap-5 md:grid-cols-2">
        {items.map((u: any, idx: number) => (
          <Link
            key={u.id}
            to={`/users/${u.id}`}
            className="group relative animate-fade-up overflow-hidden rounded-[32px] border border-black/[0.06] bg-white p-6 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
            style={{ animationDelay: `${idx * 60}ms` }}
          >
            <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-brand-100/70 blur-3xl transition-opacity group-hover:opacity-100" />
            <div className="relative flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-4">
                <Avatar name={u.name} size="lg" status={u.last_active_at && Date.now() - new Date(u.last_active_at).getTime() < 86400000 ? "online" : "offline"} />
                <div className="min-w-0">
                  <div className="truncate font-display text-xl font-extrabold tracking-[-0.03em] group-hover:text-brand-600">{u.name}</div>
                  <div className="mt-0.5 truncate text-xs text-ink-muted">{u.email}</div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {u.workspaces?.length ? (
                      u.workspaces.map((w: any) => (
                        <span key={w.workspace_id} className="inline-flex items-center gap-1 rounded-full bg-black/[0.04] px-2.5 py-1 text-[10px] font-bold text-ink-soft">
                          {w.workspace_name}
                          <span className="font-medium text-ink-faint">· {w.role}</span>
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-ink-faint">未加入任何工作区</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/[0.035] text-ink transition-all duration-300 group-hover:rotate-45 group-hover:bg-brand-500 group-hover:text-white">
                <ArrowUpRight className="h-4 w-4" />
              </div>
            </div>

            <div className="relative mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-black/[0.05] sm:grid-cols-4">
              <div className="bg-white/90 px-3.5 py-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint"><Clock3 className="h-3 w-3" /> 活跃</div>
                <div className="mt-1 font-display text-lg font-extrabold tracking-[-0.03em]">{u.active_days_30d ?? 0} <span className="text-xs font-bold text-ink-faint">天</span></div>
              </div>
              <div className="bg-white/90 px-3.5 py-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint"><UserRound className="h-3 w-3" /> 30 天任务</div>
                <div className="mt-1 font-display text-lg font-extrabold tracking-[-0.03em]">{formatNumber(u.tasks_30d)}</div>
                <div className="mt-0.5 text-[10px] font-semibold text-emerald-600">成功率 {formatPercent(u.success_rate_30d ?? 0, 1)}</div>
              </div>
              <div className="bg-white/90 px-3.5 py-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint"><Activity className="h-3 w-3" /> 30 天 Token</div>
                <div className="mt-1 font-display text-lg font-extrabold tracking-[-0.03em]">{formatTokens(u.tokens_30d)}</div>
                <div className="mt-0.5 text-[10px] font-semibold text-ink-muted">约 {formatUSD(u.cost_usd_30d)}</div>
              </div>
              <div className="bg-white/90 px-3.5 py-3">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-ink-faint"><MessageSquare className="h-3 w-3" /> 协作</div>
                <div className="mt-1 truncate text-xs font-bold text-ink-soft">评论 {formatNumber(u.comments_30d)}</div>
                <div className="mt-0.5 truncate text-[10px] font-semibold text-ink-muted">Issue {formatNumber(u.issues_created_30d)} · 文档 {formatNumber(u.docs_30d)}</div>
              </div>
            </div>

            <div className="relative mt-4 flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
              {u.last_client_type && <ClientTypeBadge type={u.last_client_type} />}
              {u.last_client_version && <span className="font-mono text-[10px] text-ink-muted">{u.last_client_version}</span>}
              {u.last_os && <Badge variant="outline">{u.last_os}</Badge>}
              <span className="inline-flex items-center gap-1">
                <span className={`h-1.5 w-1.5 rounded-full ${u.last_active_at ? "bg-emerald-500" : "bg-ink-faint"}`} />
                {u.last_active_at ? `${relativeTime(u.last_active_at)}活跃` : "暂无活跃"}
              </span>
              <span className="ml-auto">注册于 {formatDate(u.created_at)}</span>
            </div>
          </Link>
        ))}
      </div>

      {!items.length && (
        <div className="rounded-[32px] border border-dashed border-black/10 bg-white/50 py-16 text-center text-sm text-ink-muted">没有匹配的用户</div>
      )}
      <p className="text-[11px] leading-relaxed text-ink-muted">
        只读模式：账号注册与删除由 Multica 上游流程处理，控制台不提供用户修改操作。
      </p>
    </div>
  );
}
