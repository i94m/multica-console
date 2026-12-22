import { useMemo, useState } from "react";
import { RefreshButton } from "@/components/RefreshButton";
import { Link } from "react-router-dom";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Download, Info, RefreshCw, X } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { fillDailySeries, formatCompact, formatNumber, formatPercent, formatTokens, formatUSD, splitCompact } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { SortableHeader } from "@/components/SortableHeader";
import { useSort, sortItems } from "@/lib/sort";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { ChartTooltip, categoryColor, axisTick } from "@/components/charts";
import { PageFoot, Ribbon, RibbonCell, SegTabs } from "@/components/atlas";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useI18n } from "@/i18n";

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
  const { t } = useI18n();
  const [mainTab, setMainTab] = useState("usage");
  const [days, setDays] = useState(7);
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
  const rows: any[] =
    breakdown === "model"
      ? data?.by_model
      : breakdown === "workspace"
        ? data?.by_workspace
        : breakdown === "provider"
          ? data?.by_provider
          : data?.by_agent;
  const series = data ? fillDailySeries(data.series, days, () => ({ date: "", total_tokens: 0, input_tokens: 0, output_tokens: 0, cache_read_tokens: 0, cache_write_tokens: 0, tasks: 0 })) : [];
  const maxTasks = Math.max(1, ...series.map((s: any) => s.tasks ?? 0));

  return (
    <div>
      <PageHeader
        index="03"
        eyebrow="USAGE"
        suffix={t("近 {days} 天", { days })}
        title={t("用量分析")}
        description={t("按时间、工作区、Provider、模型与 Agent 多维筛选 Token、任务与估算成本。")}
        actions={
          <>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={!data?.by_model?.length}
              onClick={() => exportCSV(`usage-by-model-${days}d.csv`, data.by_model)}
            >
              <Download className="h-3.5 w-3.5" /> {t("导出 CSV")}
            </Button>
            <Select value={String(days)} onValueChange={(v) => setDays(Number(v))}>
              <SelectTrigger className="w-[104px]">
                <SelectValue placeholder={t("时间范围")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">{t("近 {days} 天", { days: 7 })}</SelectItem>
                <SelectItem value="14">{t("近 {days} 天", { days: 14 })}</SelectItem>
                <SelectItem value="30">{t("近 {days} 天", { days: 30 })}</SelectItem>
                <SelectItem value="90">{t("近 {days} 天", { days: 90 })}</SelectItem>
                <SelectItem value="180">{t("近 {days} 天", { days: 180 })}</SelectItem>
              </SelectContent>
            </Select>
            <RefreshButton loading={loading || clients.loading} error={error || clients.error} onRefresh={() => { reload(); clients.reload(); }} />
          </>
        }
      />

      {mainTab === "usage" && (
        <div className="filterbar">
          <span className="filter-label">
            <span className="tick" />
            {t("筛选")}
          </span>
          <Select value={workspaceId || SELECT_ALL} onValueChange={(v) => setWorkspaceId(v === SELECT_ALL ? "" : v)}>
            <SelectTrigger className="h-8 w-[126px] rounded-[8px] text-[11.5px]">
              <SelectValue placeholder={t("全部工作区")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SELECT_ALL}>{t("全部工作区")}</SelectItem>
              {data?.options?.workspaces?.map((w: any) => (
                <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={provider || SELECT_ALL}
            onValueChange={(v) => {
              setProvider(v === SELECT_ALL ? "" : v);
              setModel("");
            }}
          >
            <SelectTrigger className="h-8 w-[118px] rounded-[8px] text-[11.5px]">
              <SelectValue placeholder={t("全部 Provider")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SELECT_ALL}>{t("全部 Provider")}</SelectItem>
              {data?.options?.providers?.map((p: string) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={model || SELECT_ALL} onValueChange={(v) => setModel(v === SELECT_ALL ? "" : v)}>
            <SelectTrigger className="h-8 w-[178px] rounded-[8px] text-[11.5px]">
              <SelectValue placeholder={t("全部模型")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SELECT_ALL}>{t("全部模型")}</SelectItem>
              {filteredModels
                .filter((m) => !provider || m.provider === provider)
                .map((m) => (
                  <SelectItem key={`${m.provider}|${m.model}`} value={m.model}>{m.provider} / {m.model}</SelectItem>
                ))}
            </SelectContent>
          </Select>
          <Select value={agentId || SELECT_ALL} onValueChange={(v) => setAgentId(v === SELECT_ALL ? "" : v)}>
            <SelectTrigger className="h-8 w-[142px] rounded-[8px] text-[11.5px]">
              <SelectValue placeholder={t("全部 Agent")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SELECT_ALL}>{t("全部 Agent")}</SelectItem>
              {data?.options?.agents?.map((a: any) => (
                <SelectItem key={a.id} value={a.id}>{a.workspace_name} / {a.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hasFilter && (
            <Button type="button" variant="ghost" size="sm" onClick={resetFilters} className="chip-clear">
              <X className="h-3 w-3" /> {t("重置筛选")}
            </Button>
          )}
        </div>
      )}

      {mainTab === "usage" && data && (
        <Ribbon>
          <RibbonCell
            label={t("总 TOKEN")}
            tone="cobalt"
            value={splitCompact(totals.total_tokens).num}
            unit={splitCompact(totals.total_tokens).unit}
            sub={
              <>
                {t("输入")} <b>{formatTokens(totals.input_tokens)}</b> · {t("输出")} <b>{formatTokens(totals.output_tokens)}</b>
              </>
            }
          />
          <RibbonCell
            label={t("缓存 TOKEN")}
            tone="teal"
            value={splitCompact(totals.cache_read_tokens + totals.cache_write_tokens).num}
            unit={splitCompact(totals.cache_read_tokens + totals.cache_write_tokens).unit}
            sub={
              <>
                {t("缓存读取占总量")}{" "}
                <span className="ok">{formatPercent(totals.total_tokens ? totals.cache_read_tokens / totals.total_tokens : 0, 1)}</span>
              </>
            }
          />
          <RibbonCell
            label={t("任务执行次数")}
            tone="amber"
            value={formatNumber(totals.tasks)}
            sub={
              <>
                <b>{data.by_model?.length ?? 0}</b> {t("个模型")} · <b>{data.by_agent?.length ?? 0}</b> {t("个 Agent 有用量")}
              </>
            }
          />
          <RibbonCell
            label={t("估算成本")}
            tone="violet"
            value={formatUSD(totals.cost_usd)}
            sub={
              totals.unpriced_tokens > 0 ? (
                <>
                  {t("含未定价 Token")} <b>{formatTokens(totals.unpriced_tokens)}</b> · <span className="warn">{t("按公开价目估算")}</span>
                </>
              ) : (
                t("按 Provider 上报 / 公开价目估算")
              )
            }
          />
        </Ribbon>
      )}

      <Tabs value={mainTab} onValueChange={setMainTab} className="contents">
        <TabsList className="subtabs hide-scrollbar" style={{ marginTop: mainTab === "usage" ? 20 : 4 }}>
          <TabsTrigger value="usage" className={mainTab === "usage" ? "active" : ""}>
            {t("用量与任务")}
          </TabsTrigger>
          <TabsTrigger value="clients" className={mainTab === "clients" ? "active" : ""}>
            {t("客户端活跃")}
          </TabsTrigger>
          <span className="spacer" />
          <span className="side-note">{mainTab === "usage" ? "DATA SOURCE · TASK_USAGE" : "DATA SOURCE · CLIENT_USAGE"}</span>
        </TabsList>
      </Tabs>

      {mainTab === "usage" && (
        <>
          {loading && !data ? (
            <LoadingBlock />
          ) : error && !data ? (
            <ErrorBlock message={error} onRetry={reload} />
          ) : data ? (
            <>
              <section className="row" style={{ marginTop: 0 }}>
                <div className="panel panel-pad col-8">
                  <div className="panel-head" style={{ marginBottom: 8 }}>
                    <div>
                      <div className="panel-title">{t("Token 用量趋势")}</div>
                      <div className="panel-sub">{t("每日输入 / 输出 / 缓存读取 Token 合计")}</div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <div className="legend">
                        <span><i style={{ background: "var(--cobalt)" }} />{t("总 Token")}</span>
                        <span><i style={{ background: "var(--teal)" }} />{t("缓存读取")}</span>
                        <span><i style={{ background: "var(--amber)" }} />{t("输出")}</span>
                      </div>
                      <span className="tag">{t("近 {days} 天", { days })}</span>
                    </div>
                  </div>
                  <div style={{ height: 236, marginTop: 10 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={series} margin={{ left: 0, right: 6, top: 8, bottom: 0 }}>
                        <defs>
                          <linearGradient id="usageFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="var(--cobalt)" stopOpacity={0.15} />
                            <stop offset="100%" stopColor="var(--cobalt)" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="2 5" stroke="var(--line)" vertical={false} />
                        <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={30} />
                        <YAxis tickFormatter={(v) => formatCompact(v)} tick={axisTick} axisLine={false} tickLine={false} width={44} />
                        <Tooltip content={<ChartTooltip formatter={(v) => formatTokens(v)} />} cursor={{ stroke: "var(--chart-cursor)", strokeDasharray: "3 4" }} />
                        <Area type="monotone" dataKey="total_tokens" name={t("总 Token")} stroke="var(--cobalt)" strokeWidth={2.1} fill="url(#usageFill)" dot={false} activeDot={{ r: 4, fill: "var(--surface)", stroke: "var(--cobalt)", strokeWidth: 2 }} isAnimationActive={false} />
                        <Line type="monotone" dataKey="cache_read_tokens" name={t("缓存读取")} stroke="var(--teal)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey="output_tokens" name={t("输出")} stroke="var(--amber)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="col-4" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  <div className="panel panel-pad" style={{ flex: 1 }}>
                    <div className="panel-head" style={{ marginBottom: 12 }}>
                      <div>
                        <div className="panel-title">{t("每日任务次数")}</div>
                        <div className="panel-sub">{t("按模型汇总的任务执行次数")}</div>
                      </div>
                      <span className="tag mono">{formatNumber(totals.tasks)}</span>
                    </div>
                    <div className="mini-bars" style={{ height: 112 }}>
                      {series.map((s: any, i: number) => (
                        <i
                          key={s.date || i}
                          className={(s.tasks ?? 0) > maxTasks * 0.66 ? "hi" : ""}
                          style={{ height: `${Math.max(3, ((s.tasks ?? 0) / maxTasks) * 100)}%` }}
                          title={t("{date} · {count} 次", { date: s.date, count: formatNumber(s.tasks ?? 0) })}
                        />
                      ))}
                    </div>
                    <div className="axis-x" style={{ marginTop: 7 }}>
                      <span>{series[0]?.date?.slice(5) ?? ""}</span>
                      <span>{series[Math.floor(series.length / 3)]?.date?.slice(5) ?? ""}</span>
                      <span>{series[Math.floor((series.length * 2) / 3)]?.date?.slice(5) ?? ""}</span>
                      <span>{series[series.length - 1]?.date?.slice(5) ?? ""}</span>
                    </div>
                  </div>
                  <div className="callout">
                    <Info />
                    <span>
                      <b>{t("成本口径：")}</b>{t("优先取 Provider 上报的")} <span className="mono">cost_usd_ticks</span>{t("，否则按 Multica 公开价目估算；订阅通道可能无上报成本，统一标为「未定价」。")}
                    </span>
                  </div>
                </div>
              </section>

              <section className="panel" style={{ marginTop: 16 }}>
                <div className="panel-head" style={{ margin: 0, padding: "20px 24px 14px", alignItems: "center" }}>
                  <div>
                    <div className="panel-title">{t("用量明细")}</div>
                    <div className="panel-sub">{t("按维度拆分 Token、任务次数、占比与估算成本")}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <SegTabs
                      tabs={breakdownTabs.map((tb) => ({ key: tb.key, label: t(tb.label) }))}
                      active={breakdown}
                      onChange={setBreakdown}
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      disabled={!rows?.length}
                      onClick={() => exportCSV(`usage-by-${breakdown}-${days}d.csv`, rows ?? [])}
                    >
                      <Download className="h-3.5 w-3.5" /> {t("导出")}
                    </Button>
                  </div>
                </div>
                <div style={{ padding: "0 24px 20px" }}>
                  <div className="table-scroll">
                    <BreakdownTable rows={rows} kind={breakdown} totals={totals} />
                  </div>
                </div>
              </section>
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
              <Ribbon>
                <RibbonCell label={t("活跃用户")} tone="cobalt" value={formatNumber(clients.data.summary.active_users)} sub={t("近 {days} 天去重用户", { days })} />
                <RibbonCell label={t("Web 端用户")} tone="teal" value={formatNumber(clients.data.summary.web_users)} sub={t("浏览器访问")} />
                <RibbonCell label={t("桌面端用户")} tone="amber" value={formatNumber(clients.data.summary.desktop_users)} sub={t("Desktop 客户端")} />
                <RibbonCell label={t("有活跃记录天数")} tone="violet" value={formatNumber(clients.data.summary.active_days)} sub={t("近 {days} 天", { days })} />
              </Ribbon>

              <section className="panel" style={{ marginTop: 16 }}>
                <div className="panel-head" style={{ margin: 0, padding: "20px 24px 8px" }}>
                  <div>
                    <div className="panel-title">{t("每日活跃用户")}</div>
                    <div className="panel-sub">{t("按客户端类型统计每日去重活跃用户数")}</div>
                  </div>
                  <div className="legend">
                    <span><i style={{ background: "var(--cobalt)" }} />{t("总计")}</span>
                    <span><i style={{ background: "var(--teal)" }} />Web</span>
                    <span><i style={{ background: "var(--amber)" }} />{t("桌面端")}</span>
                  </div>
                </div>
                <div style={{ padding: "4px 24px 20px" }}>
                  <div style={{ height: 260 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={clients.data.daily} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="2 5" stroke="var(--line)" vertical={false} />
                        <XAxis dataKey="date" tickFormatter={(v) => v.slice(5)} tick={axisTick} axisLine={false} tickLine={false} minTickGap={30} />
                        <YAxis allowDecimals={false} tick={axisTick} axisLine={false} tickLine={false} width={28} />
                        <Tooltip content={<ChartTooltip />} />
                        <Line type="monotone" dataKey="total" name={t("总活跃")} stroke="var(--cobalt)" strokeWidth={2} dot={false} activeDot={{ r: 4, fill: "var(--surface)", stroke: "var(--cobalt)", strokeWidth: 2 }} isAnimationActive={false} />
                        <Line type="monotone" dataKey="web" name="Web" stroke="var(--teal)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                        <Line type="monotone" dataKey="desktop" name={t("桌面端")} stroke="var(--amber)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              <div className="grid gap-4 lg:grid-cols-2" style={{ marginTop: 16 }}>
                <div className="panel">
                  <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
                    <div>
                      <div className="panel-title">{t("操作系统分布")}</div>
                      <div className="panel-sub">{t("去重用户数与活跃记录")}</div>
                    </div>
                    <span className="tag mono">{clients.data.by_os.length} OS</span>
                  </div>
                  <div style={{ padding: "0 12px 12px" }}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>OS</TableHead>
                          <TableHead className="text-right">{t("用户数")}</TableHead>
                          <TableHead className="text-right">{t("活跃记录")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {clients.data.by_os.map((r: any) => (
                          <TableRow key={r.os}>
                            <TableCell className="font-mono text-[11px] font-semibold uppercase text-ink-soft">{r.os}</TableCell>
                            <TableCell className="text-right font-mono font-semibold tabular-nums">{formatNumber(r.users)}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums text-ink-muted">{formatNumber(r.records)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
                <div className="panel">
                  <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
                    <div>
                      <div className="panel-title">{t("客户端版本分布")}</div>
                      <div className="panel-sub">{t("去重用户数（Top 15）")}</div>
                    </div>
                    <span className="tag mono">{clients.data.by_version.length} VER</span>
                  </div>
                  <div style={{ padding: "0 12px 12px" }}>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("版本")}</TableHead>
                          <TableHead className="text-right">{t("用户数")}</TableHead>
                          <TableHead className="text-right">{t("活跃记录")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {clients.data.by_version.map((r: any) => (
                          <TableRow key={r.version}>
                            <TableCell>
                              <span className="tag mono">{r.version}</span>
                            </TableCell>
                            <TableCell className="text-right font-mono font-semibold tabular-nums">{formatNumber(r.users)}</TableCell>
                            <TableCell className="text-right font-mono tabular-nums text-ink-muted">{formatNumber(r.records)}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </>
      )}

      <PageFoot left={t("用量来自 task_usage 任务级账本 · 按任务日期聚合")} right="ATLAS / USAGE" />
    </div>
  );
}

function BreakdownTable({ rows, kind, totals }: { rows: any[] | undefined; kind: string; totals: any }) {
  const { t } = useI18n();
  const { sort, toggleSort } = useSort("total_tokens", "desc");
  if (!rows?.length) {
    return <div className="rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">{t("暂无用量数据")}</div>;
  }
  const labelHeader = kind === "model" ? t("模型") : kind === "workspace" ? t("工作区") : kind === "provider" ? "Provider" : t("Agent");
  const sumTokens = rows.reduce((acc, r) => acc + (r.total_tokens ?? 0), 0) || 1;
  const maxTokens = Math.max(1, ...rows.map((r) => r.total_tokens ?? 0));
  const sumCost = rows.reduce((acc, r) => acc + (r.cost_usd ?? 0), 0);
  const sumUnpriced = rows.reduce((acc, r) => acc + (r.unpriced_tokens ?? 0), 0);
  const sumTasks = rows.reduce((acc, r) => acc + (r.tasks ?? 0), 0);
  const sortedRows = sortItems(rows, sort, {
    name: (r) => r.name ?? r.model ?? r.provider ?? r.id ?? "",
    total_tokens: (r) => Number(r.total_tokens ?? 0),
    share: (r) => Number(r.total_tokens ?? 0),
    tasks: (r) => Number(r.tasks ?? 0),
    cost_usd: (r) => Number(r.cost_usd ?? 0),
    unpriced_tokens: (r) => Number(r.unpriced_tokens ?? 0),
  });

  return (
    <div className="data-table">
      <div className="dt-head">
        <SortableHeader label={labelHeader} sortKey="name" sort={sort} onToggle={toggleSort} defaultDir="asc" />
        <SortableHeader label={t("Token 用量")} sortKey="total_tokens" sort={sort} onToggle={toggleSort} defaultDir="desc" />
        <span className="r"><SortableHeader label={t("任务次数")} sortKey="tasks" sort={sort} onToggle={toggleSort} defaultDir="desc" align="right" /></span>
        <span className="r"><SortableHeader label={t("占比")} sortKey="share" sort={sort} onToggle={toggleSort} defaultDir="desc" align="right" /></span>
        <span className="r"><SortableHeader label={t("估算成本")} sortKey="cost_usd" sort={sort} onToggle={toggleSort} defaultDir="desc" align="right" /></span>
        <span className="r"><SortableHeader label={t("未定价 Token")} sortKey="unpriced_tokens" sort={sort} onToggle={toggleSort} defaultDir="desc" align="right" /></span>
      </div>
      {sortedRows.map((r: any, idx: number) => {
        const color = categoryColor(r.model ?? r.name ?? r.id ?? r.provider ?? "");
        const nameNode =
          kind === "agent" ? (
            <Link to={`/agents/${r.id}`} style={{ color: "var(--ink)", textDecoration: "none" }}>
              <b>{r.name}</b>
            </Link>
          ) : kind === "workspace" ? (
            <Link to={`/workspaces/${r.id}`} style={{ color: "var(--ink)", textDecoration: "none" }}>
              <b>{r.name}</b>
            </Link>
          ) : kind === "model" ? (
            <b>{r.name}</b>
          ) : (
            <b>{r.name}</b>
          );
        const sub =
          kind === "model"
            ? t("{id} · 缓存读取 {tokens}", { id: r.id, tokens: formatTokens(r.cache_read_tokens) })
            : kind === "agent"
              ? t("缓存读取 {tokens} · 成本 {cost}", { tokens: formatTokens(r.cache_read_tokens ?? 0), cost: formatUSD(r.cost_usd) })
              : t("缓存读取 {tokens}", { tokens: formatTokens(r.cache_read_tokens ?? 0) });
        return (
          <div key={`${r.id}-${r.name}-${idx}`} className="dt-row">
            <div className="dt-model">
              <i style={{ background: color }} />
              <div style={{ minWidth: 0 }}>
                {nameNode}
                <small style={{ display: "block", marginTop: 2 }}>{sub}</small>
              </div>
            </div>
            <div className="dt-metric">
              <div className="dt-track">
                <b style={{ width: `${Math.max(2, ((r.total_tokens ?? 0) / maxTokens) * 100)}%`, background: color }} />
              </div>
              <span className="dt-num">{formatTokens(r.total_tokens)}</span>
            </div>
            <span className="dt-num r">{formatNumber(r.tasks)}</span>
            <span className="dt-num r">{formatPercent((r.total_tokens ?? 0) / sumTokens, 1)}</span>
            <span className="dt-num r">{formatUSD(r.cost_usd)}</span>
            <span className="dt-num r" style={r.unpriced_tokens > 0 ? { color: "var(--warning)" } : undefined}>
              {r.unpriced_tokens > 0 ? formatTokens(r.unpriced_tokens) : "—"}
            </span>
          </div>
        );
      })}
      <div className="dt-total">
        <span>{t("合计 · {count} 个{label}", { count: rows.length, label: labelHeader })}</span>
        <span className="mono">{formatTokens(sumTokens)}</span>
        <span className="r mono">{formatNumber(sumTasks || totals?.tasks)}</span>
        <span className="r mono">100%</span>
        <span className="r mono">{formatUSD(sumCost || totals?.cost_usd)}</span>
        <span className="r mono" style={sumUnpriced > 0 ? { color: "var(--warning)" } : undefined}>
          {sumUnpriced > 0 ? formatTokens(sumUnpriced) : "—"}
        </span>
      </div>
    </div>
  );
}
