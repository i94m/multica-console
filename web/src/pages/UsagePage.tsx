import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Activity, Download, Info, RefreshCw, Users, Wallet, X, Zap } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatCompact, formatNumber, formatTokens, formatUSD } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock, SectionTabs } from "@/components/ui/misc";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ChartTooltip } from "@/components/charts";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

function exportCSV(filename: string, rows: Record<string, any>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const esc = (v: any) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "\ufeff" + [headers.join(","), ...rows.map((r) => headers.map((h) => esc(r[h])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const breakdownTabs = [
  { key: "model", label: "按模型" },
  { key: "workspace", label: "按工作区" },
  { key: "provider", label: "按 Provider" },
  { key: "agent", label: "按 Agent" },
];

function UsageTile({
  label,
  value,
  hint,
  icon,
  tone,
}: {
  label: string;
  value: string;
  hint: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <Card className="relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-faint">{label}</div>
          <div className="mt-2 truncate font-display text-[28px] font-extrabold leading-none tracking-[-0.04em]">{value}</div>
          <div className="mt-2 text-[11px] leading-relaxed text-ink-muted">{hint}</div>
        </div>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${tone}`}>{icon}</div>
      </div>
    </Card>
  );
}

export default function UsagePage() {
  const [mainTab, setMainTab] = useState("usage");
  const [days, setDays] = useState(30);
  const [workspaceId, setWorkspaceId] = useState("");
  const [provider, setProvider] = useState("");
  const [model, setModel] = useState("");
  const [agentId, setAgentId] = useState("");
  const [breakdown, setBreakdown] = useState("model");

  const query = buildQuery({ days, workspace_id: workspaceId, provider, model, agent_id: agentId });
  const { data, loading, error, reload } = useFetch<any>(`/api/usage${query}`);
  const clients = useFetch<any>(`/api/usage/clients?days=${days}`);

  const filteredModels = useMemo(() => {
    const list = data?.options?.models ?? [];
    return [...new Set(list.map((m: any) => `${m.provider}|${m.model}`) as string[])].map((s) => {
      const [p, ...rest] = s.split("|");
      return { provider: p, model: rest.join("|") };
    });
  }, [data?.options?.models]);

  const resetFilters = () => {
    setWorkspaceId("");
    setProvider("");
    setModel("");
    setAgentId("");
  };
  const hasFilter = workspaceId || provider || model || agentId;
  const totals = data?.totals;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Analytics"
        title="用量分析"
        description="Token 消耗、任务执行与客户端活跃度，多维度切片分析。"
        actions={
          <>
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-32">
              <option value={7}>近 7 天</option>
              <option value={14}>近 14 天</option>
              <option value={30}>近 30 天</option>
              <option value={90}>近 90 天</option>
              <option value={180}>近 180 天</option>
            </Select>
            <Button variant="secondary" size="icon" onClick={() => { reload(); clients.reload(); }} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </>
        }
      />

      <SectionTabs
        tabs={[
          { key: "usage", label: "用量与任务" },
          { key: "clients", label: "客户端活跃" },
        ]}
        active={mainTab}
        onChange={setMainTab}
        className="mb-1"
      />

      {mainTab === "usage" && (
        <>
          <Card className="animate-fade-up p-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="hidden pl-3 pr-1 text-[10px] font-bold uppercase tracking-[0.16em] text-ink-faint md:block">筛选</div>
              <Select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="h-9 w-auto min-w-[128px] border-transparent bg-black/[0.035] text-xs hover:bg-black/[0.06] focus-visible:bg-white">
                <option value="">全部工作区</option>
                {data?.options?.workspaces?.map((w: any) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </Select>
              <Select value={provider} onChange={(e) => { setProvider(e.target.value); setModel(""); }} className="h-9 w-auto min-w-[118px] border-transparent bg-black/[0.035] text-xs hover:bg-black/[0.06] focus-visible:bg-white">
                <option value="">全部 Provider</option>
                {data?.options?.providers?.map((p: string) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </Select>
              <Select value={model} onChange={(e) => setModel(e.target.value)} className="h-9 w-auto max-w-[240px] border-transparent bg-black/[0.035] text-xs hover:bg-black/[0.06] focus-visible:bg-white">
                <option value="">全部模型</option>
                {filteredModels
                  .filter((m) => !provider || m.provider === provider)
                  .map((m) => (
                    <option key={`${m.provider}|${m.model}`} value={m.model}>{m.provider} / {m.model}</option>
                  ))}
              </Select>
              <Select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="h-9 w-auto max-w-[220px] border-transparent bg-black/[0.035] text-xs hover:bg-black/[0.06] focus-visible:bg-white">
                <option value="">全部 Agent</option>
                {data?.options?.agents?.map((a: any) => (
                  <option key={a.id} value={a.id}>{a.workspace_name} / {a.name}</option>
                ))}
              </Select>
              {hasFilter && (
                <button
                  onClick={resetFilters}
                  className="ml-auto inline-flex items-center gap-1 rounded-full bg-brand-500 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-brand-600"
                >
                  <X className="h-3 w-3" /> 清除筛选
                </button>
              )}
            </div>
          </Card>

          {loading && !data ? (
            <LoadingBlock />
          ) : error && !data ? (
            <ErrorBlock message={error} onRetry={reload} />
          ) : data ? (
            <>
              <div className="grid animate-fade-up grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <UsageTile
                  label="总 Token"
                  value={formatTokens(totals.total_tokens)}
                  hint={`输入 ${formatTokens(totals.input_tokens)} · 输出 ${formatTokens(totals.output_tokens)}`}
                  icon={<Activity className="h-4 w-4" />}
                  tone="bg-brand-50 text-brand-600"
                />
                <UsageTile
                  label="缓存 Token"
                  value={formatTokens(totals.cache_read_tokens + totals.cache_write_tokens)}
                  hint={`读取 ${formatTokens(totals.cache_read_tokens)} · 写入 ${formatTokens(totals.cache_write_tokens)}`}
                  icon={<RefreshCw className="h-4 w-4" />}
                  tone="bg-violet-50 text-violet-600"
                />
                <UsageTile
                  label="任务执行次数"
                  value={formatNumber(totals.tasks)}
                  hint={`${data.by_model?.length ?? 0} 个模型 · ${data.by_agent?.length ?? 0} 个 Agent 有用量`}
                  icon={<Zap className="h-4 w-4" />}
                  tone="bg-emerald-50 text-emerald-600"
                />
                <UsageTile
                  label="估算成本"
                  value={formatUSD(totals.cost_usd)}
                  hint={
                    totals.unpriced_tokens > 0
                      ? `含未定价模型 ${formatTokens(totals.unpriced_tokens)} Token`
                      : "Provider 上报或按公开价目估算"
                  }
                  icon={<Wallet className="h-4 w-4" />}
                  tone="bg-amber-50 text-amber-600"
                />
              </div>

              <div className="grid grid-cols-12 gap-4">
                <div className="relative col-span-12 overflow-hidden rounded-[28px] border border-black/[0.06] bg-white p-6 shadow-soft lg:col-span-8">
                  <div className="pointer-events-none absolute inset-0">
                    <div className="absolute -right-20 -top-24 h-72 w-72 rounded-full bg-brand-400/15 blur-[90px]" />
                    <div className="absolute -bottom-28 left-10 h-64 w-64 rounded-full bg-mint/20 blur-[90px]" />
                  </div>
                  <div className="relative z-10 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-lg font-bold tracking-[-0.025em] text-ink">Token 用量趋势</h3>
                      <p className="mt-1 text-xs text-ink-muted">每日输入 / 输出 / 缓存读取 Token 合计</p>
                    </div>
                    <span className="rounded-full border border-black/[0.06] bg-black/[0.03] px-3 py-1.5 text-[10px] font-semibold text-ink-soft">
                      近 {days} 天
                    </span>
                  </div>
                  <div className="relative z-10 mt-4 h-[260px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.series} margin={{ left: 0, right: 6, top: 8, bottom: 0 }}>
                        <defs>
                          <linearGradient id="usageTotal" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#5B5BF5" stopOpacity={0.28} />
                            <stop offset="60%" stopColor="#14B8A6" stopOpacity={0.08} />
                            <stop offset="100%" stopColor="#14B8A6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 6" stroke="rgba(17,19,24,0.06)" vertical={false} />
                        <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} minTickGap={28} />
                        <YAxis tickFormatter={(v) => formatCompact(v)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} width={46} />
                        <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} cursor={{ stroke: "rgba(17,19,24,0.14)", strokeDasharray: "4 4" }} />
                        <Area type="monotone" dataKey="total_tokens" name="总 Token" stroke="#5B5BF5" strokeWidth={2.5} fill="url(#usageTotal)" activeDot={{ r: 4, fill: "#5B5BF5", stroke: "#fff", strokeWidth: 2 }}  isAnimationActive={false} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="col-span-12 flex flex-col gap-4 lg:col-span-4">
                  <Card className="flex-1 p-6">
                    <div>
                      <h3 className="font-display text-lg font-bold tracking-[-0.025em]">每日任务次数</h3>
                      <p className="mt-1 text-xs text-ink-muted">按模型汇总的任务执行次数</p>
                    </div>
                    <div className="mt-4 h-[150px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.series} margin={{ left: 0, right: 4, top: 6, bottom: 0 }} barCategoryGap="24%">
                          <CartesianGrid strokeDasharray="3 6" stroke="rgba(17,19,24,0.06)" vertical={false} />
                          <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} minTickGap={30} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} width={28} />
                          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(17,19,24,0.03)" }} />
                          <Bar dataKey="tasks" name="任务次数" fill="#5b5bf5" radius={[4, 4, 0, 0]}  isAnimationActive={false} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </Card>
                  <div className="flex items-start gap-3 rounded-[24px] border border-amber-200/60 bg-amber-50/60 p-4 text-[11px] leading-relaxed text-amber-900/75">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <span>成本优先取 Provider 上报的 <span className="font-mono">cost_usd_ticks</span>，否则按 Multica 公开价目估算；订阅通道可能无上报成本，标为“未定价”。</span>
                  </div>
                </div>
              </div>

              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 p-6 pb-3">
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-[-0.025em]">用量明细</h3>
                    <p className="mt-1 text-xs text-ink-muted">按维度拆分 Token、任务次数与估算成本</p>
                  </div>
                  {breakdown === "model" && (
                    <Button variant="secondary" size="sm" onClick={() => exportCSV(`usage-by-model-${days}d.csv`, data.by_model)}>
                      <Download className="h-3.5 w-3.5" /> 导出 CSV
                    </Button>
                  )}
                </div>
                <CardContent className="px-2 pb-2 pt-0">
                  <div className="px-4">
                    <SectionTabs tabs={breakdownTabs} active={breakdown} onChange={setBreakdown} />
                  </div>
                  <BreakdownTable
                    rows={
                      breakdown === "model"
                        ? data.by_model
                        : breakdown === "workspace"
                          ? data.by_workspace
                          : breakdown === "provider"
                            ? data.by_provider
                            : data.by_agent
                    }
                    kind={breakdown}
                  />
                </CardContent>
              </Card>
            </>
          ) : null}
        </>
      )}

      {mainTab === "clients" && (
        <>
          {clients.loading && !clients.data ? (
            <LoadingBlock />
          ) : clients.error && !clients.data ? (
            <ErrorBlock message={clients.error} onRetry={clients.reload} />
          ) : clients.data ? (
            <>
              <div className="grid animate-fade-up grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <UsageTile label="活跃用户" value={formatNumber(clients.data.summary.active_users)} hint={`近 ${days} 天去重用户`} icon={<Users className="h-4 w-4" />} tone="bg-brand-50 text-brand-600" />
                <UsageTile label="Web 端用户" value={formatNumber(clients.data.summary.web_users)} hint="浏览器访问" icon={<Activity className="h-4 w-4" />} tone="bg-violet-50 text-violet-600" />
                <UsageTile label="桌面端用户" value={formatNumber(clients.data.summary.desktop_users)} hint="Desktop 客户端" icon={<Activity className="h-4 w-4" />} tone="bg-emerald-50 text-emerald-600" />
                <UsageTile label="有活跃记录天数" value={formatNumber(clients.data.summary.active_days)} hint={`近 ${days} 天`} icon={<RefreshCw className="h-4 w-4" />} tone="bg-amber-50 text-amber-600" />
              </div>

              <Card className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 p-6 pb-2">
                  <div>
                    <h3 className="font-display text-lg font-bold tracking-[-0.025em]">每日活跃用户</h3>
                    <p className="mt-1 text-xs text-ink-muted">按客户端类型统计每日去重活跃用户数</p>
                  </div>
                  <div className="flex items-center gap-3 rounded-full bg-black/[0.03] px-3 py-1.5 text-[10px] font-semibold text-ink-muted">
                    <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-brand-500" />总计</span>
                    <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-teal-500" />Web</span>
                    <span className="flex items-center gap-1.5"><i className="h-1.5 w-1.5 rounded-full bg-orange-400" />桌面端</span>
                  </div>
                </div>
                <CardContent className="pt-3">
                  <div className="h-[280px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={clients.data.daily} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 6" stroke="rgba(17,19,24,0.06)" vertical={false} />
                        <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} minTickGap={26} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: "#8F919D" }} axisLine={false} tickLine={false} width={28} />
                        <Tooltip content={<ChartTooltip />} />
                        <Line type="monotone" dataKey="total" name="总活跃" stroke="#5b5bf5" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }}  isAnimationActive={false} />
                        <Line type="monotone" dataKey="web" name="Web" stroke="#14b8a6" strokeWidth={2} dot={false}  isAnimationActive={false} />
                        <Line type="monotone" dataKey="desktop" name="桌面端" stroke="#ff7a59" strokeWidth={2} dot={false}  isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card className="overflow-hidden">
                  <div className="p-6 pb-3">
                    <h3 className="font-display text-lg font-bold tracking-[-0.025em]">操作系统分布</h3>
                    <p className="mt-1 text-xs text-ink-muted">去重用户数与活跃记录</p>
                  </div>
                  <CardContent className="px-2 pb-2 pt-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>OS</TableHead>
                          <TableHead className="text-right">用户数</TableHead>
                          <TableHead className="text-right">活跃记录</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {clients.data.by_os.map((r: any) => (
                          <TableRow key={r.os}>
                            <TableCell className="font-semibold uppercase tracking-wide">{r.os}</TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">{formatNumber(r.users)}</TableCell>
                            <TableCell className="text-right tabular-nums text-ink-muted">{formatNumber(r.records)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
                <Card className="overflow-hidden">
                  <div className="p-6 pb-3">
                    <h3 className="font-display text-lg font-bold tracking-[-0.025em]">客户端版本分布</h3>
                    <p className="mt-1 text-xs text-ink-muted">去重用户数（Top 15）</p>
                  </div>
                  <CardContent className="px-2 pb-2 pt-0">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>版本</TableHead>
                          <TableHead className="text-right">用户数</TableHead>
                          <TableHead className="text-right">活跃记录</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {clients.data.by_version.map((r: any) => (
                          <TableRow key={r.version}>
                            <TableCell>
                              <span className="rounded-full bg-black/[0.04] px-2.5 py-1 font-mono text-[11px] font-semibold text-ink-soft">{r.version}</span>
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">{formatNumber(r.users)}</TableCell>
                            <TableCell className="text-right tabular-nums text-ink-muted">{formatNumber(r.records)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
              </div>
            </>
          ) : null}
        </>
      )}
    </div>
  );
}

function BreakdownTable({ rows, kind }: { rows: any[] | undefined; kind: string }) {
  if (!rows?.length) {
    return <div className="py-14 text-center text-xs text-ink-muted">暂无用量数据</div>;
  }
  const labelHeader = kind === "model" ? "模型" : kind === "workspace" ? "工作区" : kind === "provider" ? "Provider" : "Agent";
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{labelHeader}</TableHead>
          <TableHead className="text-right">任务</TableHead>
          <TableHead className="text-right">输入</TableHead>
          <TableHead className="text-right">输出</TableHead>
          <TableHead className="text-right">缓存读取</TableHead>
          <TableHead className="text-right">总 Token</TableHead>
          <TableHead className="text-right">估算成本</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((r: any, idx: number) => (
          <TableRow key={`${r.id}-${r.name}-${idx}`}>
            <TableCell>
              {kind === "agent" ? (
                <div>
                  <Link to={`/agents/${r.id}`} className="font-bold hover:text-brand-600 hover:underline">{r.name}</Link>
                  <div className="text-[11px] text-ink-muted">{r.sub}</div>
                </div>
              ) : kind === "model" ? (
                <div>
                  <div className="font-mono text-xs font-bold text-ink">{r.name}</div>
                  <div className="mt-1 inline-flex rounded-full bg-black/[0.04] px-2 py-0.5 text-[10px] font-semibold text-ink-muted">{r.id}</div>
                </div>
              ) : kind === "workspace" ? (
                <Link to={`/workspaces/${r.id}`} className="font-bold hover:text-brand-600 hover:underline">{r.name}</Link>
              ) : (
                <span className="inline-flex rounded-full bg-brand-50 px-2.5 py-1 text-xs font-bold text-brand-700">{r.name}</span>
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(r.tasks)}</TableCell>
            <TableCell className="text-right tabular-nums text-ink-soft">{formatTokens(r.input_tokens)}</TableCell>
            <TableCell className="text-right tabular-nums text-ink-soft">{formatTokens(r.output_tokens)}</TableCell>
            <TableCell className="text-right tabular-nums text-ink-muted">{formatTokens(r.cache_read_tokens)}</TableCell>
            <TableCell className="text-right font-bold tabular-nums">{formatTokens(r.total_tokens)}</TableCell>
            <TableCell className="text-right tabular-nums">
              <div className="flex items-center justify-end gap-1.5">
                {r.unpriced_tokens > 0 && (
                  <Badge variant="outline" className="border-amber-200 bg-amber-50 text-[10px] text-amber-700">未定价部分</Badge>
                )}
                <span className="font-semibold">{formatUSD(r.cost_usd)}</span>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
