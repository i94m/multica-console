import { useState } from "react";
import { Link } from "react-router-dom";
import { Award, Bot, Cpu, FolderKanban, RefreshCw, Sparkles, Users } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import {
  formatBytes,
  formatNumber,
  formatPercent,
  formatTokens,
  formatUSD,
  relativeTime,
  splitCompact,
} from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock, SectionTabs } from "@/components/ui/misc";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/Avatar";
import { StatusBadge } from "@/components/StatusBadge";
import { NoteStrip, PageFoot, Ribbon, RibbonCell, SegTabs } from "@/components/atlas";
import { TONE_CLASS, toneFor } from "@/lib/tone";

type MetricDef = {
  key: string;
  label: string;
  dir?: "asc" | "desc";
  filter?: (item: any) => boolean;
  format: (v: any, item: any) => string;
};

type CategoryDef = {
  key: string;
  label: string;
  items: any[];
  metrics: MetricDef[];
};

const RANGE_TABS = [
  { key: "7d", label: "近 7 天" },
  { key: "30d", label: "近 1 个月" },
  { key: "all", label: "全部" },
] as const;

type RangeKey = (typeof RANGE_TABS)[number]["key"];

const RANGE_LABEL: Record<RangeKey, string> = {
  "7d": "近 7 天",
  "30d": "近 1 个月",
  all: "全部",
};

const categoryIcons: Record<string, React.ReactNode> = {
  workspaces: <FolderKanban className="h-4 w-4" />,
  users: <Users className="h-4 w-4" />,
  agents: <Bot className="h-4 w-4" />,
  skills: <Sparkles className="h-4 w-4" />,
  models: <Cpu className="h-4 w-4" />,
  projects: <FolderKanban className="h-4 w-4" />,
};

function buildCategories(data: any): CategoryDef[] {
  return [
    {
      key: "workspaces",
      label: "工作区",
      items: data.workspaces ?? [],
      metrics: [
        { key: "tokens", label: "Token 用量", format: (v) => formatTokens(v) },
        { key: "tasks", label: "任务数", format: (v) => formatNumber(v) },
        { key: "active_users", label: "活跃用户", format: (v) => formatNumber(v) },
        { key: "issues_done", label: "完成 Issue", format: (v) => formatNumber(v) },
        { key: "issues_created", label: "新增 Issue", format: (v) => formatNumber(v) },
        { key: "cost_usd", label: "估算成本", format: (v) => formatUSD(v) },
      ],
    },
    {
      key: "users",
      label: "用户",
      items: data.users ?? [],
      metrics: [
        { key: "tokens", label: "Token 用量", format: (v) => formatTokens(v) },
        { key: "tasks", label: "发起任务", format: (v) => formatNumber(v) },
        { key: "active_days", label: "活跃天数", format: (v) => `${formatNumber(v)} 天` },
        { key: "comments", label: "评论互动", format: (v) => formatNumber(v) },
        { key: "issues_created", label: "创建 Issue", format: (v) => formatNumber(v) },
        { key: "actions", label: "操作次数", format: (v) => formatNumber(v) },
      ],
    },
    {
      key: "agents",
      label: "Agent",
      items: data.agents ?? [],
      metrics: [
        { key: "tokens", label: "Token 用量", format: (v) => formatTokens(v) },
        { key: "tasks", label: "任务数", format: (v) => formatNumber(v) },
        {
          key: "success_rate",
          label: "成功率（≥100任务）",
          filter: (item) => item.completed + item.failed + item.cancelled >= 100,
          format: (v) => formatPercent(v, 1),
        },
        { key: "comments", label: "评论互动", format: (v) => formatNumber(v) },
        { key: "actions", label: "平台动作", format: (v) => formatNumber(v) },
        { key: "assigned_issues", label: "负责 Issue", format: (v) => formatNumber(v) },
      ],
    },
    {
      key: "skills",
      label: "Skill",
      items: data.skills ?? [],
      metrics: [
        { key: "agent_count", label: "绑定 Agent", format: (v) => `${formatNumber(v)} 个` },
        { key: "bound_agent_tokens", label: "覆盖 Agent Token", format: (v) => formatTokens(v) },
        { key: "version_count", label: "版本数", format: (v) => `${formatNumber(v)} 版` },
        { key: "total_bytes", label: "内容体量", format: (v) => formatBytes(v) },
        { key: "file_count", label: "文件数", format: (v) => formatNumber(v) },
        { key: "line_count", label: "内容行数", format: (v) => `${formatNumber(v)} 行` },
      ],
    },
    {
      key: "models",
      label: "模型",
      items: data.models ?? [],
      metrics: [
        { key: "tokens", label: "Token 用量", format: (v) => formatTokens(v) },
        { key: "cost_usd", label: "估算成本", format: (v) => formatUSD(v) },
        { key: "tasks", label: "任务次数", format: (v) => formatNumber(v) },
      ],
    },
    {
      key: "projects",
      label: "项目",
      items: data.projects ?? [],
      metrics: [
        { key: "tokens", label: "关联 Token", format: (v) => formatTokens(v) },
        { key: "issue_count", label: "Issue 数", format: (v) => formatNumber(v) },
        { key: "done_issue_count", label: "已完成 Issue", format: (v) => formatNumber(v) },
        {
          key: "completion_rate",
          label: "完成率",
          filter: (item) => item.issue_count > 0,
          format: (v) => formatPercent(v, 0),
        },
        { key: "tasks", label: "关联任务", format: (v) => formatNumber(v) },
      ],
    },
  ];
}

function identity(kind: string, item: any): { av: React.ReactNode; title: React.ReactNode; sub: string } {
  const tone = toneFor(item.name ?? item.title ?? "?");
  const initial = ((item.name ?? item.title ?? "?").trim().slice(0, 1) || "?").toUpperCase();
  switch (kind) {
    case "workspaces":
      return {
        av: <span className={`bt-av ${TONE_CLASS[tone]}`}>{initial}</span>,
        title: (
          <Link to={`/workspaces/${item.id}`} className="link-quiet" style={{ color: "var(--ink)" }}>
            {item.name}
          </Link>
        ),
        sub: `${item.slug} · ${item.members} 名成员 · ${item.agents} 个 Agent`,
      };
    case "users":
      return {
        av: <Avatar name={item.name} size="sm" />,
        title: (
          <Link to={`/users/${item.id}`} style={{ color: "var(--ink)", textDecoration: "none" }}>
            {item.name}
          </Link>
        ),
        sub: item.email,
      };
    case "agents":
      return {
        av: (
          <Avatar
            name={item.name}
            size="sm"
            status={item.status === "working" ? "working" : "idle"}
          />
        ),
        title: (
          <Link to={`/agents/${item.id}`} style={{ color: "var(--ink)", textDecoration: "none" }}>
            {item.name}
          </Link>
        ),
        sub: `${item.workspace_name ?? "-"} · ${item.model ?? "默认模型"}`,
      };
    case "skills":
      return {
        av: (
          <span className={`bt-av ${TONE_CLASS[tone]}`}>
            <Sparkles className="h-3.5 w-3.5" />
          </span>
        ),
        title: (
          <Link to={`/skills/${item.id}`} style={{ color: "var(--ink)", textDecoration: "none" }}>
            {item.name}
          </Link>
        ),
        sub: `${item.workspace_name} · rev ${item.revision} · ${item.creator_name ?? "-"}`,
      };
    case "models":
      return {
        av: <span className={`bt-av ${TONE_CLASS[tone]}`}>{categoryIcons.models}</span>,
        title: <span className="font-mono text-[11px] font-bold text-ink">{item.name}</span>,
        sub: `${item.provider} · 输入 ${formatTokens(item.input_tokens)} · 输出 ${formatTokens(item.output_tokens)}`,
      };
    case "projects":
      return {
        av: <span className={`bt-av ${TONE_CLASS[tone]}`}>{categoryIcons.projects}</span>,
        title: <span>{item.title}</span>,
        sub: `${item.workspace_name} · ${item.priority} · 更新于 ${relativeTime(item.updated_at)}`,
      };
    default:
      return { av: null, title: item.name ?? item.title, sub: "" };
  }
}

function secondary(kind: string, item: any): { label: string; value: string; ok?: boolean; warn?: boolean }[] {
  switch (kind) {
    case "workspaces":
      return [
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "成功率", value: item.completed + item.failed + item.cancelled > 0 ? formatPercent(item.success_rate, 1) : "-", ok: true },
        { label: "Issue", value: `${item.issues_done}/${item.issues_total}` },
        { label: "评论", value: formatNumber(item.comments) },
        { label: "文档", value: formatNumber(item.docs) },
      ];
    case "users":
      return [
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "成功率", value: item.completed + item.failed + item.cancelled > 0 ? formatPercent(item.success_rate, 1) : "-", ok: true },
        { label: "活跃", value: `${item.active_days} 天` },
        { label: "评论", value: formatNumber(item.comments) },
        { label: "操作", value: formatNumber(item.actions) },
      ];
    case "agents":
      return [
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "成功率", value: item.completed + item.failed + item.cancelled > 0 ? formatPercent(item.success_rate, 1) : "-", ok: true },
        { label: "负责 Issue", value: `${item.done_issues}/${item.assigned_issues}` },
        { label: "评论", value: formatNumber(item.comments) },
        { label: "平台动作", value: formatNumber(item.actions) },
      ];
    case "skills":
      return [
        { label: "绑定 Agent", value: `${item.enabled_agent_count}/${item.agent_count}` },
        { label: "版本", value: `${item.version_count} 版` },
        { label: "文件", value: `${item.file_count} 个` },
        { label: "覆盖 Token", value: formatTokens(item.bound_agent_tokens) },
        { label: "内容行数", value: `${formatNumber(item.line_count)} 行` },
      ];
    case "models":
      return [
        { label: "任务次数", value: formatNumber(item.tasks) },
        { label: "估算成本", value: formatUSD(item.cost_usd) },
        { label: "输入", value: formatTokens(item.input_tokens) },
        { label: "输出", value: formatTokens(item.output_tokens) },
        { label: "未定价", value: item.unpriced_tokens > 0 ? formatTokens(item.unpriced_tokens) : "—", warn: item.unpriced_tokens > 0 },
      ];
    case "projects":
      return [
        { label: "Issue", value: `${item.done_issue_count}/${item.issue_count}`, ok: true },
        { label: "完成率", value: item.issue_count > 0 ? formatPercent(item.completion_rate, 0) : "-" },
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "Token", value: formatTokens(item.tokens) },
        { label: "成本", value: formatUSD(item.cost_usd) },
      ];
    default:
      return [];
  }
}

export default function RankingsPage() {
  const [range, setRange] = useState<RangeKey>("7d");
  const [workspaceId, setWorkspaceId] = useState("");
  const [tab, setTab] = useState("workspaces");
  const [metricByCat, setMetricByCat] = useState<Record<string, string>>({});
  const daysParam = range === "7d" ? 7 : range === "30d" ? 30 : "all";
  const rangeLabel = RANGE_LABEL[range];

  const { data, loading, error, reload } = useFetch<any>(
    `/api/rankings${buildQuery({ days: daysParam, workspace_id: workspaceId })}`,
  );

  const header = (
    <PageHeader
      index="02"
      eyebrow="LEADERBOARD"
      suffix={rangeLabel}
      title="排行榜"
      description="工作区、用户、Agent、Skill、模型与项目的多维排名，用数据看见谁在创造价值。"
      actions={
        <>
          <SegTabs
            tabs={RANGE_TABS.map((t) => ({ key: t.key, label: t.label }))}
            active={range}
            onChange={(k) => setRange(k as RangeKey)}
          />
          <Select value={workspaceId || SELECT_ALL} onValueChange={(v) => setWorkspaceId(v === SELECT_ALL ? "" : v)}>
            <SelectTrigger className="w-[132px]">
              <SelectValue placeholder="全部工作区" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={SELECT_ALL}>全部工作区</SelectItem>
              {data?.workspaces?.map((w: any) => (
                <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="secondary" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </>
      }
    />
  );

  if (loading && !data) {
    return (
      <div>
        {header}
        <LoadingBlock label="正在计算排行榜..." />
      </div>
    );
  }
  if (error && !data) {
    return (
      <div>
        {header}
        <ErrorBlock message={error} onRetry={reload} />
      </div>
    );
  }
  if (!data) return null;

  const categories = buildCategories(data);
  const cat = categories.find((c) => c.key === tab) ?? categories[0];
  const metric = cat.metrics.find((m) => m.key === (metricByCat[cat.key] ?? cat.metrics[0].key)) ?? cat.metrics[0];
  let items = [...cat.items];
  if (metric.filter) items = items.filter(metric.filter);
  const dir = metric.dir === "asc" ? 1 : -1;
  items.sort((a, b) => {
    const av = a[metric.key];
    const bv = b[metric.key];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (av !== bv) return (av - bv) * dir;
    const at = Number(a.tasks) || 0;
    const bt = Number(b.tasks) || 0;
    if (at !== bt) return bt - at;
    const an = a.name ?? a.title ?? "";
    const bn = b.name ?? b.title ?? "";
    return String(an).localeCompare(String(bn));
  });

  const maxVal = Math.max(1, ...items.map((it) => Math.abs(Number(it[metric.key]) || 0)));
  const summary = data.summary ?? {};
  const usePodium = items.length >= 4;
  const podiumItems = usePodium ? items.slice(0, 3) : [];
  const restItems = usePodium ? items.slice(3) : items;

  const barFor = (item: any) => {
    const val = Number(item[metric.key]) || 0;
    return Math.max(4, Math.round((Math.abs(val) / maxVal) * 100));
  };

  const tabs = categories.map((c) => ({
    key: c.key,
    label: c.label,
    count: c.items.length,
  }));

  const totalSplit = splitCompact(summary.total_tokens);
  const selectedWs = workspaceId ? data.workspaces?.find((w: any) => w.id === workspaceId)?.name ?? "" : "";
  const scopeLabel = selectedWs && cat.key !== "workspaces" ? `工作区 ${selectedWs}` : "全部工作区";
  const colLabels = [
    ...secondary(cat.key, items[0] ?? {}),
  ];
  const podiumTones = ["first", "second", "third"];
  const podiumColors = ["var(--cobalt)", "var(--teal)", "var(--amber)"];

  return (
    <div>
      {header}

      <Ribbon>
        <RibbonCell
          label="TOKEN 总用量"
          tone="cobalt"
          value={totalSplit.num}
          unit={totalSplit.unit}
          sub={
            <>
              估算成本 <b>{formatUSD(summary.total_cost_usd)}</b>
              {summary.unpriced_tokens > 0 ? <> · 未定价 <b>{formatTokens(summary.unpriced_tokens)}</b></> : null}
            </>
          }
        />
        <RibbonCell
          label="任务总数"
          tone="teal"
          value={formatNumber(summary.total_tasks)}
          sub={
            <>
              成功率 <span className="ok">{formatPercent(summary.success_rate, 1)}</span> · 完成 <b>{formatNumber(summary.completed_tasks)}</b>
            </>
          }
        />
        <RibbonCell
          label="参与主体"
          tone="violet"
          value={formatNumber(summary.active_agents)}
          unit="Agents"
          sub={
            <>
              <b>{formatNumber(summary.active_users)}</b> 活跃用户 · <b>{formatNumber(summary.active_workspaces)}</b> 活跃工作区
            </>
          }
        />
        <RibbonCell
          label="统计周期"
          tone="amber"
          value={range === "all" ? "全部" : range === "30d" ? "近 1" : "近 7"}
          unit={range === "all" ? undefined : range === "30d" ? "个月" : "天"}
          sub={
            <>
              {selectedWs ? `已筛选工作区 · ${selectedWs}` : "全部工作区与主体"} · <b>实时聚合</b>
            </>
          }
        />
      </Ribbon>

      <SectionTabs tabs={tabs} active={cat.key} onChange={(k) => setTab(k)} className="mt-[22px] mb-4" />

      <section className="panel">
        <div className="board-head">
          <div>
            <div className="board-title-row">
              <div className="board-title">{cat.label}排行榜</div>
              <span className="tag">{items.length} 个条目</span>
            </div>
            <div className="panel-sub" style={{ marginTop: 5 }}>
              {rangeLabel} · 按 <b style={{ color: "var(--ink-soft)" }}>{metric.label}</b> {metric.dir === "asc" ? "升序" : "降序"} · {scopeLabel}
            </div>
          </div>
          <Tabs
            value={metric.key}
            onValueChange={(v) => setMetricByCat((prev) => ({ ...prev, [cat.key]: v }))}
            className="contents"
          >
            <TabsList className="board-metric-tabs hide-scrollbar">
              {cat.metrics.map((m) => (
                <TabsTrigger key={m.key} value={m.key} className={m.key === metric.key ? "active" : ""}>
                  {m.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </div>

        <div className="board-body">
          {!items.length ? (
            <div className="rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">
              这个时间范围内暂无{cat.label}数据
            </div>
          ) : (
            <>
              {usePodium && (
                <div className="podium">
                  {podiumItems.map((item, idx) => {
                    const idt = identity(cat.key, item);
                    const val = metric.format(item[metric.key], item);
                    const bar = barFor(item);
                    const chips = secondary(cat.key, item).slice(0, 4);
                    return (
                      <div key={item.id} className={`podium-card ${podiumTones[idx]}`}>
                        <div className="podium-top">
                          <span className="podium-rank">{String(idx + 1).padStart(2, "0")}</span>
                          <span className="podium-badge">
                            <Award className="h-[13px] w-[13px]" /> TOP {idx + 1}
                          </span>
                        </div>
                        <div className="podium-id">
                          {idt.av}
                          <div style={{ minWidth: 0 }}>
                            <div className="podium-name">{idt.title}</div>
                            <div className="podium-sub" title={idt.sub}>{idt.sub}</div>
                          </div>
                        </div>
                        <div className="podium-metric">
                          <span className="k">{metric.label}</span>
                          <span className="v">{val}</span>
                        </div>
                        <div className="podium-bar">
                          <b style={{ width: `${bar}%`, background: podiumColors[idx] }} />
                        </div>
                        <div className="podium-foot chips">
                          {chips.map((c) => (
                            <span key={c.label}>
                              {c.label}{" "}
                              <em className={c.ok ? "ok" : c.warn ? "warn" : ""}>{c.value}</em>
                            </span>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="table-scroll">
                <div className="bt-wrap">
                  <div className="board-table">
                    <div className="bt-head">
                      <span>排名</span>
                      <span>{cat.label}</span>
                      <span>{metric.label}</span>
                      {Array.from({ length: 5 }).map((_, i) => (
                        <span key={i} className="r">{colLabels[i]?.label ?? ""}</span>
                      ))}
                    </div>
                    {restItems.map((item, idx) => {
                      const rank = (usePodium ? 4 : 1) + idx;
                      const idt = identity(cat.key, item);
                      const val = metric.format(item[metric.key], item);
                      const bar = barFor(item);
                      const cols = secondary(cat.key, item);
                      return (
                        <div key={item.id} className="bt-row">
                          <span className="bt-rank">{String(rank).padStart(2, "0")}</span>
                          <div className="bt-id">
                            {idt.av}
                            <div style={{ minWidth: 0 }}>
                              <div className="bt-name">
                                {idt.title}
                                {cat.key === "models" && item.unpriced_tokens > 0 && (
                                  <span className="tag" style={{ marginLeft: 6, height: 18, color: "var(--warning)", borderColor: "rgba(154,91,11,.14)", background: "var(--warning-bg)" }}>
                                    未定价
                                  </span>
                                )}
                                {cat.key === "projects" && item.status && (
                                  <span style={{ marginLeft: 6 }}><StatusBadge status={item.status} /></span>
                                )}
                              </div>
                              <div className="bt-sub" title={idt.sub}>{idt.sub}</div>
                            </div>
                          </div>
                          <div className="bt-metric">
                            <div className="bt-track">
                              <b style={{ width: `${bar}%` }} />
                            </div>
                            <span className="bt-val">{val}</span>
                          </div>
                          {Array.from({ length: 5 }).map((_, i) => {
                            const c = cols[i];
                            if (!c) return <span key={i} className="bt-num r">—</span>;
                            return (
                              <span key={i} className={`${c.ok ? "bt-ok" : "bt-num"} r`} style={c.warn ? { color: "var(--warning)" } : undefined}>
                                {c.value}
                              </span>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      <NoteStrip
        lead="口径"
        items={[
          "排名数据来自只读视图，按所选时间范围实时聚合",
          "用户 Token 按任务发起人归因（initiator / originator）",
          "Skill 覆盖 Token 为绑定 Agent 同期用量之和",
        ]}
      />
      <PageFoot left="ATLAS / LEADERBOARD · 6 类榜单 · 多指标切换" right="READ ONLY · 实时聚合" />
    </div>
  );
}
