import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock3, Database, RefreshCw, Server, Wifi, WifiOff } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatNumber, formatTokens, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { StatusBadge } from "@/components/StatusBadge";

const providerTones: Record<string, string> = {
  opencode: "bg-brand-50 text-brand-700",
  claude: "bg-orange-50 text-orange-700",
  codex: "bg-emerald-50 text-emerald-700",
  zcode: "bg-violet-50 text-violet-700",
  hermes: "bg-sky-50 text-sky-700",
  openclaw: "bg-rose-50 text-rose-700",
};

export default function RuntimesPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/runtimes");
  const sys = useFetch<any>("/api/system");
  const [statusFilter, setStatusFilter] = useState("");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const all = data?.items ?? [];
  const items = all.filter((r: any) => !statusFilter || r.status === statusFilter);
  const online = all.filter((r: any) => r.status === "online").length;
  const total = all.length;
  const providers = [...new Set(all.map((r: any) => r.provider))] as string[];
  const providerCounts = providers
    .map((p) => ({ name: p, count: all.filter((r: any) => r.provider === p).length }))
    .sort((a, b) => b.count - a.count);
  const maxProvider = Math.max(1, ...providerCounts.map((p) => p.count));

  const tiles = [
    { label: "Runtime 总数", value: formatNumber(total), hint: `${providers.length} 种 Provider`, icon: <Server className="h-4 w-4" />, tone: "bg-black/[0.04] text-ink-soft" },
    { label: "在线", value: formatNumber(online), hint: total ? `在线率 ${((online / total) * 100).toFixed(0)}%` : "-", icon: <Wifi className="h-4 w-4" />, tone: "bg-emerald-50 text-emerald-600" },
    { label: "离线", value: formatNumber(total - online), hint: "长时间离线可考虑清理", icon: <WifiOff className="h-4 w-4" />, tone: "bg-amber-50 text-amber-600" },
    {
      label: "用量汇总状态",
      value: sys.data?.rollup?.watermark_at ? relativeTime(sys.data.rollup.watermark_at) : "-",
      hint: `数据库 ${((sys.data?.db_size_bytes ?? 0) / 1024 / 1024 / 1024).toFixed(2)} GB · 延迟 ${sys.data?.db_latency_ms ?? "-"} ms`,
      icon: <Clock3 className="h-4 w-4" />,
      tone: "bg-brand-50 text-brand-600",
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Infrastructure"
        title="运行时"
        description="Agent 运行节点（Runtime）的在线状态、Provider 分布与最近心跳。"
        actions={
          <>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-32">
              <option value="">全部状态</option>
              <option value="online">在线</option>
              <option value="offline">离线</option>
            </Select>
            <Button variant="secondary" size="icon" onClick={() => { reload(); sys.reload(); }} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {tiles.map((t) => (
          <Card key={t.label} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{t.label}</div>
                <div className="mt-2 truncate font-display text-[26px] font-extrabold leading-none tracking-[-0.04em]">{t.value}</div>
                <div className="mt-2 text-[11px] leading-relaxed text-ink-muted">{t.hint}</div>
              </div>
              <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${t.tone}`}>{t.icon}</div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-4">
        <Card className="col-span-12 p-6 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">Provider 分布</h3>
              <p className="mt-1 text-xs text-ink-muted">按 Runtime 数量统计</p>
            </div>
            <Database className="h-4 w-4 text-ink-faint" />
          </div>
          <div className="mt-5 space-y-3.5">
            {providerCounts.map((p, i) => (
              <div key={p.name}>
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${providerTones[p.name] ?? "bg-black/[0.05] text-ink-soft"}`}>{p.name}</span>
                  <span className="font-bold tabular-nums text-ink">{p.count}</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.045]">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${(p.count / maxProvider) * 100}%`,
                      background: ["#5b5bf5", "#14b8a6", "#ff7a59", "#f59e0b", "#57b8ff", "#a78bfa"][i % 6],
                    }}
                  />
                </div>
              </div>
            ))}
            {!providerCounts.length && <p className="py-8 text-center text-xs text-ink-muted">暂无 Runtime</p>}
          </div>
        </Card>

        <div className="col-span-12 grid grid-cols-2 gap-4 lg:col-span-7 lg:grid-cols-3">
          {[
            { label: "Multica 版本", value: sys.data?.version ?? "-", sub: "当前运行镜像" },
            { label: "数据库大小", value: `${((sys.data?.db_size_bytes ?? 0) / 1024 / 1024 / 1024).toFixed(2)} GB`, sub: "Multica 主库" },
            { label: "只读延迟", value: `${sys.data?.db_latency_ms ?? "-"} ms`, sub: "控制台只读连接" },
          ].map((b) => (
            <Card key={b.label} className="col-span-2 flex flex-col justify-between bg-gradient-to-br from-white to-black/[0.02] p-5 sm:col-span-1 lg:col-span-1">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">{b.label}</div>
              <div className="mt-3 font-display text-[22px] font-extrabold leading-tight tracking-[-0.035em]">{b.value}</div>
              <div className="mt-1.5 text-[10px] text-ink-faint">{b.sub}</div>
            </Card>
          ))}
          <Card className="col-span-2 flex items-center justify-between gap-3 bg-gradient-to-br from-amber-50 to-white p-5 lg:col-span-3">
            <div className="min-w-0">
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-700/70">上次汇总</div>
              <div className="mt-2 truncate text-xs font-bold text-ink">{sys.data?.rollup?.last_run_finished_at ? relativeTime(sys.data.rollup.last_run_finished_at) : "-"}</div>
              {sys.data?.rollup?.last_error && <div className="mt-1 truncate text-[10px] text-red-600">报错：{sys.data.rollup.last_error}</div>}
            </div>
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white text-amber-600 shadow-sm">
              <Clock3 className="h-4 w-4" />
            </div>
          </Card>
        </div>
      </div>

      <div>
        <div className="mb-3 flex items-center justify-between px-1">
          <h2 className="font-display text-lg font-bold tracking-[-0.025em]">全部 Runtime <span className="ml-1 rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-bold text-ink-muted">{items.length}</span></h2>
        </div>
        <div className="space-y-2.5">
          {items.map((r: any, idx: number) => (
            <div
              key={r.id}
              className="group animate-fade-up rounded-[24px] border border-black/[0.06] bg-white p-4 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift md:px-5"
              style={{ animationDelay: `${Math.min(idx, 12) * 25}ms` }}
            >
              <div className="flex flex-wrap items-center gap-4">
                <div className="flex min-w-[230px] flex-1 items-center gap-3">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${r.status === "online" ? "bg-gradient-to-br from-emerald-400 to-teal-300 text-white" : "bg-black/[0.045] text-ink-faint"}`}>
                    <Server className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-bold tracking-[-0.01em]">{r.custom_name || r.name}</span>
                      <StatusBadge status={r.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-ink-muted">
                      <Link to={`/workspaces/${r.workspace_id}`} className="rounded-full bg-black/[0.04] px-2 py-0.5 font-semibold hover:text-brand-600">{r.workspace_name}</Link>
                      <span className="font-mono text-ink-faint">{r.id.slice(0, 8)}</span>
                      {r.owner_name && <span>· {r.owner_name}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex min-w-[150px] flex-wrap items-center gap-1.5">
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${providerTones[r.provider] ?? "bg-black/[0.05] text-ink-soft"}`}>{r.provider}</span>
                  <span className="rounded-full bg-black/[0.04] px-2.5 py-1 text-[10px] font-semibold text-ink-muted">{r.runtime_mode}</span>
                </div>

                <div className="hidden min-w-0 max-w-[220px] flex-1 xl:block">
                  <div className="truncate text-[11px] text-ink-muted" title={r.device_info ?? ""}>{r.device_info || "—"}</div>
                  <div className="mt-0.5 text-[10px] text-ink-faint">创建于 {formatDate(r.created_at)}</div>
                </div>

                <div className="flex min-w-[220px] items-center justify-end gap-4 text-right">
                  <div>
                    <div className="font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{formatNumber(r.tasks_30d)}</div>
                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">30 天任务</div>
                  </div>
                  <div>
                    <div className="font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{formatTokens(r.tokens_30d)}</div>
                    <div className="text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">Token</div>
                  </div>
                  <div className="min-w-[72px]">
                    <div className="text-[11px] font-semibold text-ink-soft">{r.last_seen_at ? relativeTime(r.last_seen_at) : "-"}</div>
                    <div className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.1em] text-ink-faint">心跳</div>
                  </div>
                </div>
              </div>
            </div>
          ))}
          {!items.length && (
            <div className="rounded-[32px] border border-dashed border-black/10 bg-white/50 py-16 text-center text-sm text-ink-muted">暂无 Runtime</div>
          )}
        </div>
      </div>
    </div>
  );
}
