import { Link, useParams } from "react-router-dom";
import { Activity, ArrowUpRight, Clock3, FileText, MessageSquare, MessagesSquare, MonitorSmartphone, RefreshCw, Sparkles, Zap } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatDateTime, formatDuration, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge, ClientTypeBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";

export default function UserDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/users/${id}`);

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { user: u, workspaces, activity, tasks, task_stats_30d, contributions } = data;
  const contrib = contributions ?? {};
  const contribTiles = [
    { label: "30 天 Token 用量", value: formatTokens(contrib.tokens_30d), hint: `估算成本 ${formatUSD(contrib.cost_usd_30d)}${contrib.unpriced_tokens_30d > 0 ? " · 含未定价" : ""}`, icon: <Activity className="h-4 w-4" />, tone: "bg-brand-50 text-brand-600" },
    { label: "评论互动", value: formatNumber(contrib.comments_30d), hint: `平台操作 ${formatNumber(contrib.actions_30d)} 次`, icon: <MessageSquare className="h-4 w-4" />, tone: "bg-emerald-50 text-emerald-600" },
    { label: "创建 Issue", value: formatNumber(contrib.issues_created_30d), hint: `沉淀文档 ${formatNumber(contrib.docs_30d)} 篇`, icon: <FileText className="h-4 w-4" />, tone: "bg-violet-50 text-violet-600" },
    { label: "对话会话", value: formatNumber(contrib.chat_sessions_30d), hint: `任务成功率 ${formatPercent(contrib.success_rate_30d ?? 0, 1)}`, icon: <MessagesSquare className="h-4 w-4" />, tone: "bg-amber-50 text-amber-600" },
  ];

  const stats = [
    { label: "30 天发起任务", value: formatNumber(task_stats_30d.total), hint: `成功 ${task_stats_30d.completed} · 失败 ${task_stats_30d.failed} · 取消 ${task_stats_30d.cancelled}`, icon: <Activity className="h-4 w-4" />, tone: "bg-brand-50 text-brand-600" },
    { label: "30 天活跃天数", value: `${u.active_days_30d ?? 0} 天`, hint: `最近活跃 ${u.last_active_at ? relativeTime(u.last_active_at) : "-"}`, icon: <Clock3 className="h-4 w-4" />, tone: "bg-emerald-50 text-emerald-600" },
    { label: "最近客户端", value: u.last_client_version ?? "-", hint: `${u.last_client_type ?? "-"} · ${u.last_os ?? "-"}`, icon: <MonitorSmartphone className="h-4 w-4" />, tone: "bg-violet-50 text-violet-600" },
    { label: "所属工作区", value: formatNumber(workspaces.length), hint: workspaces.map((w: any) => w.workspace_name).join(" / ") || "暂无", icon: <Sparkles className="h-4 w-4" />, tone: "bg-amber-50 text-amber-600" },
  ];

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: "用户", to: "/users" }, { label: u.name }]} />

      <div className="relative animate-fade-up overflow-hidden rounded-[32px] border border-black/[0.06] bg-white shadow-soft">
        <div className="relative overflow-hidden bg-gradient-to-br from-violet-100 via-white to-brand-50 px-6 pb-10 pt-7 md:px-8">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-violet-300/30 blur-3xl" />
            <div className="absolute right-24 top-4 h-32 w-32 rounded-full border border-black/[0.05]" />
            <div className="grain absolute inset-0 opacity-40" />
          </div>
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <Avatar name={u.name} size="xl" className="drop-shadow-lg" />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-0.04em]">{u.name}</h1>
                  {u.deleted_at ? <StatusBadge status="archived" label="已删除" /> : <StatusBadge status="online" label="正常" />}
                </div>
                <p className="mt-1 text-sm text-ink-muted">{u.email}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                  <span>注册于 {formatDate(u.created_at)}</span>
                  {u.onboarded_at && <span>· 完成引导 {formatDate(u.onboarded_at)}</span>}
                  {u.timezone && <span className="rounded-full bg-white/70 px-2 py-0.5 font-semibold">{u.timezone}</span>}
                  {u.language && <span className="rounded-full bg-white/70 px-2 py-0.5 font-semibold">{u.language}</span>}
                </div>
              </div>
            </div>
            <Button variant="secondary" size="icon" onClick={reload} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-px bg-black/[0.05] lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{s.label}</span>
                <span className={`flex h-7 w-7 items-center justify-center rounded-xl ${s.tone}`}>{s.icon}</span>
              </div>
              <div className="mt-2 truncate font-display text-2xl font-extrabold tracking-[-0.04em]">{s.value}</div>
              <div className="mt-1 truncate text-[11px] text-ink-muted">{s.hint}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {contribTiles.map((t) => (
          <Card key={t.label} className="p-5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{t.label}</div>
                <div className="mt-2 truncate font-display text-2xl font-extrabold tracking-[-0.04em]">{t.value}</div>
                <div className="mt-1 truncate text-[11px] text-ink-muted">{t.hint}</div>
              </div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${t.tone}`}>{t.icon}</div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-12 overflow-hidden lg:col-span-8">
          <div className="flex items-center justify-between p-6 pb-3">
            <div>
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">最近发起任务</h3>
              <p className="mt-1 text-xs text-ink-muted">最近 20 条任务</p>
            </div>
            <span className="rounded-full bg-black/[0.04] px-3 py-1.5 text-[11px] font-bold text-ink-soft">{tasks?.length ?? 0} 条</span>
          </div>
          <CardContent className="max-h-[640px] space-y-1.5 overflow-auto pr-4 pt-0 scrollbar-thin">
            {tasks?.map((t: any) => (
              <div key={t.id} className="flex items-center gap-3 rounded-2xl px-3 py-2.5 transition hover:bg-black/[0.025]">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Link to={`/agents/${t.agent_id}`} className="truncate text-sm font-bold hover:text-brand-600 hover:underline">{t.agent_name}</Link>
                    <StatusBadge status={t.status} />
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                    <span>{t.workspace_name}</span>
                    <span className="truncate max-w-[320px]">{t.trigger_summary || t.failure_reason || "—"}</span>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[11px] font-semibold text-ink-soft">{formatDuration(t.duration_seconds)}</div>
                  <div className="mt-0.5 text-[10px] text-ink-faint">{relativeTime(t.created_at)}</div>
                </div>
              </div>
            ))}
            {!tasks?.length && <p className="py-10 text-center text-xs text-ink-muted">暂无任务</p>}
          </CardContent>
        </Card>

        <div className="col-span-12 space-y-4 lg:col-span-4">
          <Card className="p-6">
            <h3 className="font-display text-lg font-bold tracking-[-0.025em]">工作区成员关系</h3>
            <div className="mt-4 space-y-2">
              {workspaces.map((w: any) => (
                <Link key={w.workspace_id} to={`/workspaces/${w.workspace_id}`} className="group flex items-center justify-between rounded-2xl bg-black/[0.025] px-3.5 py-3 transition hover:bg-brand-50">
                  <div>
                    <div className="text-sm font-bold group-hover:text-brand-700">{w.workspace_name}</div>
                    <div className="mt-0.5 text-[10px] text-ink-faint">加入于 {formatDate(w.created_at)}</div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={w.role} />
                    <ArrowUpRight className="h-3.5 w-3.5 text-ink-faint transition group-hover:text-brand-600" />
                  </div>
                </Link>
              ))}
              {!workspaces.length && <p className="py-4 text-center text-xs text-ink-muted">暂无工作区</p>}
            </div>
            <div className="mt-4 space-y-2 border-t border-black/[0.05] pt-4 text-xs">
              <div className="flex justify-between"><span className="text-ink-muted">用户 ID</span><span className="font-mono text-[10px] text-ink-soft">{u.id}</span></div>
              <div className="flex justify-between"><span className="text-ink-muted">最近心跳 Runtime</span><span className="font-semibold">{u.last_runtime_count ?? "-"}</span></div>
              <div className="flex justify-between"><span className="text-ink-muted">最近活跃</span><span className="font-semibold">{u.last_active_at ? formatDateTime(u.last_active_at) : "-"}</span></div>
            </div>
          </Card>

          <Card className="overflow-hidden p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">客户端活跃</h3>
              <span className="text-[10px] font-semibold text-ink-faint">最近 {activity?.length ?? 0} 条</span>
            </div>
            <div className="mt-4 max-h-[300px] space-y-2 overflow-auto pr-1 scrollbar-thin">
              {activity?.slice(0, 20).map((a: any, i: number) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded-2xl bg-black/[0.025] px-3 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold">{a.activity_date}</span>
                      <ClientTypeBadge type={a.client_type} />
                    </div>
                    <div className="mt-1 truncate text-[10px] text-ink-muted">{a.client_version} · {a.os}{a.workspace_name ? ` · ${a.workspace_name}` : ""}</div>
                  </div>
                  <div className="shrink-0 text-right text-[10px] text-ink-faint">
                    <div>{relativeTime(a.last_active_at)}</div>
                    {a.runtime_count != null && <div className="mt-0.5">Runtime {a.runtime_count}</div>}
                  </div>
                </div>
              ))}
              {!activity?.length && <p className="py-8 text-center text-xs text-ink-muted">暂无活跃记录</p>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
