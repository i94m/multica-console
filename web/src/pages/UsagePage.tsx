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
import { Activity, Download, RefreshCw, Users, Wallet } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatCompact, formatNumber, formatPercent, formatTokens, formatUSD } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock, SectionTabs } from "@/components/ui/misc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/StatCard";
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

  return (
    <div className="space-y-5">
      <PageHeader
        title="用量分析"
        description="Token 消耗、任务执行与客户端活跃度的多维度分析"
        actions={
          <div className="flex items-center gap-2">
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-28">
              <option value={7}>近 7 天</option>
              <option value={14}>近 14 天</option>
              <option value={30}>近 30 天</option>
              <option value={90}>近 90 天</option>
              <option value={180}>近 180 天</option>
            </Select>
            <Button variant="outline" size="icon" onClick={() => { reload(); clients.reload(); }} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        }
      />

      <SectionTabs
        tabs={[
          { key: "usage", label: "用量与任务" },
          { key: "clients", label: "客户端活跃" },
        ]}
        active={mainTab}
        onChange={setMainTab}
      />

      {mainTab === "usage" && (
        <>
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">工作区</label>
                <Select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="w-40">
                  <option value="">全部工作区</option>
                  {data?.options?.workspaces?.map((w: any) => (
                    <option key={w.id} value={w.id}>{w.name}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Provider</label>
                <Select value={provider} onChange={(e) => { setProvider(e.target.value); setModel(""); }} className="w-36">
                  <option value="">全部 Provider</option>
                  {data?.options?.providers?.map((p: string) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">模型</label>
                <Select value={model} onChange={(e) => setModel(e.target.value)} className="w-64">
                  <option value="">全部模型</option>
                  {filteredModels
                    .filter((m) => !provider || m.provider === provider)
                    .map((m) => (
                      <option key={`${m.provider}|${m.model}`} value={m.model}>{m.provider} / {m.model}</option>
                    ))}
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] text-muted-foreground">Agent</label>
                <Select value={agentId} onChange={(e) => setAgentId(e.target.value)} className="w-48">
                  <option value="">全部 Agent</option>
                  {data?.options?.agents?.map((a: any) => (
                    <option key={a.id} value={a.id}>{a.workspace_name} / {a.name}</option>
                  ))}
                </Select>
              </div>
              {hasFilter && (
                <Button variant="ghost" size="sm" onClick={resetFilters}>清除筛选</Button>
              )}
            </CardContent>
          </Card>

          {loading && !data ? (
            <LoadingBlock />
          ) : error && !data ? (
            <ErrorBlock message={error} onRetry={reload} />
          ) : data ? (
            <>
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard
                  title="总 Token"
                  value={formatTokens(data.totals.total_tokens)}
                  hint={`输入 ${formatTokens(data.totals.input_tokens)} · 输出 ${formatTokens(data.totals.output_tokens)}`}
                  icon={<Activity className="h-4 w-4" />}
                  accent="blue"
                />
                <StatCard
                  title="缓存 Token"
                  value={formatTokens(data.totals.cache_read_tokens + data.totals.cache_write_tokens)}
                  hint={`Read ${formatTokens(data.totals.cache_read_tokens)} · Write ${formatTokens(data.totals.cache_write_tokens)}`}
                  icon={<RefreshCw className="h-4 w-4" />}
                  accent="violet"
                />
                <StatCard
                  title="任务执行次数"
                  value={formatNumber(data.totals.tasks)}
                  hint={`${data.by_model?.length ?? 0} 个模型 · ${data.by_agent?.length ?? 0} 个 Agent 有用量`}
                  icon={<Users className="h-4 w-4" />}
                  accent="emerald"
                />
                <StatCard
                  title="估算成本"
                  value={formatUSD(data.totals.cost_usd)}
                  hint={
                    data.totals.unpriced_tokens > 0
                      ? `含未定价模型 ${formatTokens(data.totals.unpriced_tokens)} Token，未计入成本`
                      : "Provider 上报或按公开价目估算"
                  }
                  icon={<Wallet className="h-4 w-4" />}
                  accent="amber"
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle>Token 用量趋势</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">每日输入 / 输出 / 缓存读取 Token 合计</p>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                          <defs>
                            <linearGradient id="usageTotal" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.25} />
                              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                          <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} minTickGap={24} />
                          <YAxis tickFormatter={(v) => formatCompact(v)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} width={48} />
                          <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} />
                          <Area type="monotone" dataKey="total_tokens" name="总 Token" stroke="#3b82f6" strokeWidth={2} fill="url(#usageTotal)" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>每日任务次数</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">按模型汇总的任务执行次数</p>
                  </CardHeader>
                  <CardContent>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={data.series} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                          <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} minTickGap={30} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} width={32} />
                          <Tooltip content={<ChartTooltip />} />
                          <Bar dataKey="tasks" name="任务次数" fill="#10b981" radius={[3, 3, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader className="flex-row items-center justify-between space-y-0 pb-3">
                  <div>
                    <CardTitle>用量明细</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">按维度拆分 Token、任务次数与成本</p>
                  </div>
                  {breakdown === "model" && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => exportCSV(`usage-by-model-${days}d.csv`, data.by_model)}
                    >
                      <Download className="h-3.5 w-3.5" /> 导出 CSV
                    </Button>
                  )}
                </CardHeader>
                <CardContent>
                  <SectionTabs tabs={breakdownTabs} active={breakdown} onChange={setBreakdown} />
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

              <div className="rounded-lg border border-dashed bg-muted/30 px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
                成本口径：优先使用 Provider 上报的 <span className="font-mono">cost_usd_ticks</span>（1e-10 USD），否则按 Multica 公开价目表估算；订阅制通道（如 opencode / GLM 套餐）可能没有上报成本，页面会标注“未定价模型”，该部分 Token 不计入估算成本。
              </div>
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
              <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                <StatCard title="活跃用户" value={formatNumber(clients.data.summary.active_users)} hint={`近 ${days} 天去重用户`} icon={<Users className="h-4 w-4" />} accent="blue" />
                <StatCard title="Web 端用户" value={formatNumber(clients.data.summary.web_users)} hint="浏览器访问" icon={<Activity className="h-4 w-4" />} accent="violet" />
                <StatCard title="桌面端用户" value={formatNumber(clients.data.summary.desktop_users)} hint="Desktop 客户端" icon={<Activity className="h-4 w-4" />} accent="emerald" />
                <StatCard title="有活跃记录天数" value={formatNumber(clients.data.summary.active_days)} hint={`近 ${days} 天`} icon={<RefreshCw className="h-4 w-4" />} accent="amber" />
              </div>

              <Card>
                <CardHeader>
                  <CardTitle>每日活跃用户</CardTitle>
                  <p className="mt-1 text-xs text-muted-foreground">按客户端类型统计每日去重活跃用户数</p>
                </CardHeader>
                <CardContent>
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={clients.data.daily} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                        <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} minTickGap={24} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#6b7280" }} axisLine={false} tickLine={false} width={28} />
                        <Tooltip content={<ChartTooltip />} />
                        <Line type="monotone" dataKey="total" name="总活跃" stroke="#3b82f6" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="web" name="Web" stroke="#8b5cf6" strokeWidth={1.5} dot={false} />
                        <Line type="monotone" dataKey="desktop" name="桌面端" stroke="#10b981" strokeWidth={1.5} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-4 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>操作系统分布</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">去重用户数</p>
                  </CardHeader>
                  <CardContent className="px-2 pb-2">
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
                            <TableCell className="font-medium uppercase">{r.os}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(r.users)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(r.records)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle>客户端版本分布</CardTitle>
                    <p className="mt-1 text-xs text-muted-foreground">去重用户数（Top 15）</p>
                  </CardHeader>
                  <CardContent className="px-2 pb-2">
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
                            <TableCell className="font-mono text-xs">{r.version}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(r.users)}</TableCell>
                            <TableCell className="text-right tabular-nums">{formatNumber(r.records)}</TableCell>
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
    return <div className="py-10 text-center text-xs text-muted-foreground">暂无用量数据</div>;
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
        {rows.map((r: any) => (
          <TableRow key={r.id}>
            <TableCell>
              {kind === "agent" ? (
                <div>
                  <Link to={`/agents/${r.id}`} className="font-medium hover:text-primary hover:underline">
                    {r.name}
                  </Link>
                  <div className="text-[11px] text-muted-foreground">{r.sub}</div>
                </div>
              ) : kind === "model" ? (
                <div>
                  <div className="font-mono text-xs font-medium">{r.name}</div>
                  <div className="text-[11px] text-muted-foreground">{r.id}</div>
                </div>
              ) : kind === "workspace" ? (
                <Link to={`/workspaces/${r.id}`} className="font-medium hover:text-primary hover:underline">{r.name}</Link>
              ) : (
                <span className="font-medium">{r.name}</span>
              )}
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(r.tasks)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatTokens(r.input_tokens)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatTokens(r.output_tokens)}</TableCell>
            <TableCell className="text-right tabular-nums">{formatTokens(r.cache_read_tokens)}</TableCell>
            <TableCell className="text-right font-medium tabular-nums">{formatTokens(r.total_tokens)}</TableCell>
            <TableCell className="text-right tabular-nums">
              <div className="flex items-center justify-end gap-1.5">
                {r.unpriced_tokens > 0 && <Badge variant="outline" className="text-[10px]">未定价部分</Badge>}
                <span>{formatUSD(r.cost_usd)}</span>
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
