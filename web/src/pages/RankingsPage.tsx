import { useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  Award,
  Bot,
  Boxes,
  Cpu,
  Crown,
  FolderKanban,
  Layers,
  MessageSquare,
  RefreshCw,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import {
  formatBytes,
  formatNumber,
  formatPercent,
  formatTokens,
  formatUSD,
  relativeTime,
} from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock, SectionTabs } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/Avatar";
import { StatusBadge } from "@/components/StatusBadge";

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
  icon: React.ReactNode;
  items: any[];
  metrics: MetricDef[];
};

const categoryIcons: Record<string, React.ReactNode> = {
  workspaces: <FolderKanban className="h-4 w-4" />,
  users: <Users className="h-4 w-4" />,
  agents: <Bot className="h-4 w-4" />,
  skills: <Sparkles className="h-4 w-4" />,
  models: <Cpu className="h-4 w-4" />,
  projects: <Layers className="h-4 w-4" />,
};

const podiumTones = [
  {
    card: "bg-gradient-to-br from-amber-100 via-white to-white border-amber-200/70",
    badge: "bg-gradient-to-br from-amber-400 to-orange-400 text-white shadow-[0_8px_20px_-8px_rgba(245,158,11,0.8)]",
    icon: "from-amber-400 to-orange-400",
  },
  {
    card: "bg-gradient-to-br from-slate-100 via-white to-white border-slate-200/80",
    badge: "bg-gradient-to-br from-slate-400 to-slate-500 text-white",
    icon: "from-slate-400 to-slate-500",
  },
  {
    card: "bg-gradient-to-br from-orange-100 via-white to-white border-orange-200/70",
    badge: "bg-gradient-to-br from-orange-400 to-rose-400 text-white",
    icon: "from-orange-400 to-rose-400",
  },
];

function buildCategories(data: any): CategoryDef[] {
  return [
    {
      key: "workspaces",
      label: "工作区",
      icon: categoryIcons.workspaces,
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
      icon: categoryIcons.users,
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
      icon: categoryIcons.agents,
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
      icon: categoryIcons.skills,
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
      icon: categoryIcons.models,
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
      icon: categoryIcons.projects,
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

function identity(kind: string, item: any) {
  type Tile = { icon: React.ReactNode; title: React.ReactNode; sub?: React.ReactNode };
  switch (kind) {
    case "workspaces": {
      const idx = (item.name?.charCodeAt(0) ?? 0) % 4;
      const tones = [
        "from-brand-500 to-skyx",
        "from-teal-500 to-emerald-300",
        "from-orange-500 to-amber-300",
        "from-violet-500 to-fuchsia-300",
      ];
      return {
        icon: (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tones[idx]} font-display text-base font-extrabold text-white shadow-sm`}>
            {(item.name || "W").slice(0, 1).toUpperCase()}
          </div>
        ),
        title: (
          <Link to={`/workspaces/${item.id}`} className="font-display text-[15px] font-extrabold tracking-[-0.02em] hover:text-brand-600">
            {item.name}
          </Link>
        ),
        sub: (
          <span>
            <span className="font-mono">{item.slug}</span> · {item.members} 名成员 · {item.agents} 个 Agent
          </span>
        ),
      } satisfies Tile;
    }
    case "users":
      return {
        icon: <Avatar name={item.name} size="md" status={item.last_active_at && Date.now() - new Date(item.last_active_at).getTime() < 86400000 ? "online" : "offline"} />,
        title: (
          <Link to={`/users/${item.id}`} className="font-display text-[15px] font-extrabold tracking-[-0.02em] hover:text-brand-600">
            {item.name}
          </Link>
        ),
        sub: <span>{item.email}</span>,
      } satisfies Tile;
    case "agents":
      return {
        icon: <Avatar name={item.name} size="md" status={item.status === "working" ? "working" : "idle"} />,
        title: (
          <Link to={`/agents/${item.id}`} className="font-display text-[15px] font-extrabold tracking-[-0.02em] hover:text-brand-600">
            {item.name}
          </Link>
        ),
        sub: (
          <span>
            {item.workspace_name} · {item.owner_name ?? "-"} · {item.model ?? "默认模型"}
          </span>
        ),
      } satisfies Tile;
    case "skills": {
      const tones = [
        "from-brand-500 to-skyx",
        "from-teal-500 to-emerald-300",
        "from-orange-500 to-amber-300",
        "from-violet-500 to-fuchsia-300",
        "from-rose-500 to-orange-300",
      ];
      const idx = (item.name?.charCodeAt(0) ?? 0) % tones.length;
      return {
        icon: (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${tones[idx]} text-white shadow-sm`}>
            <Sparkles className="h-5 w-5" />
          </div>
        ),
        title: (
          <Link to={`/skills/${item.id}`} className="font-display text-[15px] font-extrabold tracking-[-0.02em] hover:text-brand-600">
            {item.name}
          </Link>
        ),
        sub: (
          <span>
            {item.workspace_name} · {item.creator_name ?? "-"} · rev {item.revision}
          </span>
        ),
      } satisfies Tile;
    }
    case "models":
      return {
        icon: (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-ink via-brand-600 to-teal-400 text-white shadow-sm">
            <Cpu className="h-5 w-5" />
          </div>
        ),
        title: <span className="break-all font-mono text-xs font-bold text-ink">{item.name}</span>,
        sub: (
          <span>
            {item.provider} · 输入 {formatTokens(item.input_tokens)} · 输出 {formatTokens(item.output_tokens)}
          </span>
        ),
      } satisfies Tile;
    case "projects":
      return {
        icon: (
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-300 text-white shadow-sm">
            <FolderKanban className="h-5 w-5" />
          </div>
        ),
        title: <span className="font-display text-[15px] font-extrabold tracking-[-0.02em]">{item.title}</span>,
        sub: (
          <span>
            {item.workspace_name} · {item.priority} · 更新于 {relativeTime(item.updated_at)}
          </span>
        ),
      } satisfies Tile;
    default:
      return { icon: null, title: item.name ?? item.title, sub: null } satisfies Tile;
  }
}

function details(kind: string, item: any): React.ReactNode {
  const chips: { label: string; value: string; tone?: string }[] = [];
  switch (kind) {
    case "workspaces":
      chips.push(
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "成功率", value: item.completed + item.failed + item.cancelled > 0 ? formatPercent(item.success_rate, 1) : "-", tone: "text-emerald-600" },
        { label: "Token", value: formatTokens(item.tokens) },
        { label: "成本", value: formatUSD(item.cost_usd) },
        { label: "Issue", value: `${item.issues_done}/${item.issues_total} 完成` },
        { label: "评论", value: formatNumber(item.comments) },
        { label: "文档", value: formatNumber(item.docs), tone: "text-ink-muted" },
        { label: "Runtime", value: `${item.runtimes_online}/${item.runtimes_total} 在线` },
      );
      break;
    case "users":
      chips.push(
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "成功率", value: item.completed + item.failed + item.cancelled > 0 ? formatPercent(item.success_rate, 1) : "-", tone: "text-emerald-600" },
        { label: "活跃", value: `${item.active_days} 天` },
        { label: "Token", value: formatTokens(item.tokens) },
        { label: "成本", value: formatUSD(item.cost_usd) },
        { label: "评论", value: formatNumber(item.comments) },
        { label: "创建 Issue", value: formatNumber(item.issues_created) },
        { label: "操作", value: formatNumber(item.actions) },
      );
      break;
    case "agents":
      chips.push(
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "成功率", value: item.completed + item.failed + item.cancelled > 0 ? formatPercent(item.success_rate, 1) : "-", tone: "text-emerald-600" },
        { label: "Token", value: formatTokens(item.tokens) },
        { label: "成本", value: formatUSD(item.cost_usd) },
        { label: "负责 Issue", value: `${item.done_issues}/${item.assigned_issues}` },
        { label: "评论", value: formatNumber(item.comments) },
        { label: "动作", value: formatNumber(item.actions) },
        { label: "Skill", value: formatNumber(item.skill_count) },
      );
      break;
    case "skills":
      chips.push(
        { label: "绑定 Agent", value: `${item.enabled_agent_count}/${item.agent_count} 启用` },
        { label: "覆盖 Token", value: formatTokens(item.bound_agent_tokens) },
        { label: "覆盖任务", value: formatNumber(item.bound_agent_tasks) },
        { label: "版本", value: `${item.version_count} 版` },
        { label: "文件", value: `${item.file_count} 个` },
        { label: "体量", value: formatBytes(item.total_bytes) },
        { label: "行数", value: formatNumber(item.line_count) },
      );
      break;
    case "models":
      chips.push(
        { label: "任务次数", value: formatNumber(item.tasks) },
        { label: "成本", value: formatUSD(item.cost_usd) },
        { label: "输入", value: formatTokens(item.input_tokens) },
        { label: "输出", value: formatTokens(item.output_tokens) },
        { label: "缓存读取", value: formatTokens(item.cache_read_tokens) },
      );
      if (item.unpriced_tokens > 0) chips.push({ label: "未定价", value: formatTokens(item.unpriced_tokens), tone: "text-amber-600" });
      break;
    case "projects":
      chips.push(
        { label: "Issue", value: `${item.done_issue_count}/${item.issue_count} 完成`, tone: "text-emerald-600" },
        { label: "完成率", value: item.issue_count > 0 ? formatPercent(item.completion_rate, 0) : "-" },
        { label: "任务", value: formatNumber(item.tasks) },
        { label: "Token", value: formatTokens(item.tokens) },
        { label: "成本", value: formatUSD(item.cost_usd) },
      );
      break;
  }
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-ink-muted">
      {chips.map((c) => (
        <span key={c.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-ink-faint">{c.label}</span>
          <span className={`font-semibold tabular-nums ${c.tone ?? "text-ink-soft"}`}>{c.value}</span>
        </span>
      ))}
    </div>
  );
}

export default function RankingsPage() {
  const [days, setDays] = useState(30);
  const [workspaceId, setWorkspaceId] = useState("");
  const [tab, setTab] = useState("workspaces");
  const [metricByCat, setMetricByCat] = useState<Record<string, string>>({});

  const { data, loading, error, reload } = useFetch<any>(
    `/api/rankings${buildQuery({ days, workspace_id: workspaceId })}`,
  );

  const header = (
    <PageHeader
      eyebrow="Leaderboard"
      title="排行榜"
      description="工作区、用户、Agent、Skill、模型与项目的多维排名，用数据看见谁在创造价值。"
      actions={
        <>
          <Select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="w-36">
            <option value="">全部工作区</option>
            {data?.workspaces?.map((w: any) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
          <Select value={days} onChange={(e) => setDays(Number(e.target.value))} className="w-28">
            <option value={7}>近 7 天</option>
            <option value={14}>近 14 天</option>
            <option value={30}>近 30 天</option>
            <option value={90}>近 90 天</option>
            <option value={180}>近 180 天</option>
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

  return (
    <div className="space-y-5">
      {header}

      {/* Summary strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">Token 总用量</div>
              <div className="mt-2 font-display text-[26px] font-extrabold leading-none tracking-[-0.04em]">
                {formatTokens(summary.total_tokens)}
              </div>
              <div className="mt-2 text-[11px] text-ink-muted">
                估算成本 {formatUSD(summary.total_cost_usd)}
                {summary.unpriced_tokens > 0 ? ` · 未定价 ${formatTokens(summary.unpriced_tokens)}` : ""}
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <Activity className="h-4 w-4" />
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">任务总数</div>
              <div className="mt-2 font-display text-[26px] font-extrabold leading-none tracking-[-0.04em]">
                {formatNumber(summary.total_tasks)}
              </div>
              <div className="mt-2 text-[11px] text-ink-muted">
                成功率 {formatPercent(summary.success_rate, 1)} · 完成 {formatNumber(summary.completed_tasks)}
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
              <Trophy className="h-4 w-4" />
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">参与主体</div>
              <div className="mt-2 font-display text-[26px] font-extrabold leading-none tracking-[-0.04em]">
                {formatNumber(summary.active_agents)}
                <span className="ml-1 text-sm font-bold text-ink-faint"> Agents</span>
              </div>
              <div className="mt-2 text-[11px] text-ink-muted">
                {formatNumber(summary.active_users)} 活跃用户 · {formatNumber(summary.active_workspaces)} 活跃工作区
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
              <Users className="h-4 w-4" />
            </div>
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-faint">统计周期</div>
              <div className="mt-2 font-display text-[26px] font-extrabold leading-none tracking-[-0.04em]">
                近 {data.days} 天
              </div>
              <div className="mt-2 text-[11px] text-ink-muted">
                {workspaceId ? `已筛选工作区 · ${data.workspaces?.find((w: any) => w.id === workspaceId)?.name ?? ""}` : "全部工作区与主体"}
              </div>
            </div>
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-amber-50 text-amber-600">
              <Award className="h-4 w-4" />
            </div>
          </div>
        </Card>
      </div>

      <SectionTabs tabs={tabs} active={cat.key} onChange={(k) => setTab(k as string)} className="mb-1" />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 p-6 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-600">{cat.icon}</div>
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">{cat.label}排行榜</h3>
              <Badge variant="secondary">{items.length} 个条目</Badge>
            </div>
            <p className="mt-1.5 text-xs text-ink-muted">
              近 {data.days} 天 · 按 {metric.label} {metric.dir === "asc" ? "升序" : "降序"}
              {workspaceId && cat.key !== "workspaces" ? " · 已按所选工作区筛选" : ""}
            </p>
          </div>
          <div className="hide-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto rounded-full bg-black/[0.035] p-1">
            {cat.metrics.map((m) => (
              <button
                key={m.key}
                onClick={() => setMetricByCat((prev) => ({ ...prev, [cat.key]: m.key }))}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-all ${
                  m.key === metric.key
                    ? "bg-ink text-white shadow-sm"
                    : "text-ink-muted hover:bg-white/70 hover:text-ink"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-6 pt-3">
          {!items.length ? (
            <div className="rounded-[24px] border border-dashed border-black/10 bg-black/[0.015] py-14 text-center text-sm text-ink-muted">
              这个时间范围内暂无{cat.label}数据
            </div>
          ) : (
            <>
              {usePodium && (
                <div className="mb-5 flex flex-col gap-4 md:flex-row">
                  {podiumItems.map((item, idx) => {
                    const tone = podiumTones[idx];
                    const idt = identity(cat.key, item);
                    const val = metric.format(item[metric.key], item);
                    const bar = barFor(item);
                    return (
                      <div
                        key={item.id}
                        className={`relative flex-1 overflow-hidden rounded-[26px] border p-5 shadow-soft transition-all duration-300 hover:-translate-y-0.5 hover:shadow-lift ${tone.card}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-sm font-extrabold ${tone.badge}`}>
                            {idx + 1}
                          </span>
                          {idx === 0 ? (
                            <Crown className="h-5 w-5 text-amber-500" />
                          ) : (
                            <Award className="h-4 w-4 text-ink-faint" />
                          )}
                        </div>
                        <div className="mt-4 flex items-start gap-3">
                          {idt.icon}
                          <div className="min-w-0 flex-1">
                            <div className="truncate">{idt.title}</div>
                            <div className="mt-1 truncate text-[10px] text-ink-muted">{idt.sub}</div>
                          </div>
                        </div>
                        <div className="mt-4 flex items-end justify-between gap-3">
                          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-ink-faint">{metric.label}</div>
                          <div className="font-display text-2xl font-extrabold leading-none tracking-[-0.04em] text-ink">{val}</div>
                        </div>
                        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-black/[0.06]">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${tone.icon}`}
                            style={{ width: `${bar}%` }}
                          />
                        </div>
                        <div className="mt-3 border-t border-black/[0.05] pt-3">{details(cat.key, item)}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-2">
                {restItems.map((item, idx) => {
                  const rank = (usePodium ? 4 : 1) + idx;
                  const idt = identity(cat.key, item);
                  const val = metric.format(item[metric.key], item);
                  const bar = barFor(item);
                  return (
                    <div
                      key={item.id}
                      className="group flex flex-wrap items-center gap-4 rounded-[24px] border border-black/[0.055] bg-white px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft md:px-5"
                    >
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-display text-xs font-extrabold tabular-nums ${
                        rank <= 3 ? "bg-gradient-to-br from-brand-500 to-skyx text-white" : "bg-black/[0.045] text-ink-muted"
                      }`}>
                        {rank}
                      </span>
                      {idt.icon}
                      <div className="min-w-[180px] flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {idt.title}
                          {cat.key === "models" && item.unpriced_tokens > 0 && (
                            <Badge variant="warning" className="text-[10px]">未定价部分</Badge>
                          )}
                          {cat.key === "projects" && item.status && <StatusBadge status={item.status} />}
                        </div>
                        <div className="mt-1 truncate text-[10px] text-ink-muted">{idt.sub}</div>
                      </div>
                      <div className="w-full max-w-[220px] flex-1">
                        <div className="mb-1.5 flex items-center justify-end">
                          <span className="font-display text-base font-extrabold tabular-nums tracking-[-0.03em]">{val}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-black/[0.05]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-brand-500 to-skyx transition-all"
                            style={{ width: `${bar}%` }}
                          />
                        </div>
                      </div>
                      <div className="w-full border-t border-black/[0.045] pt-2.5">
                        {details(cat.key, item)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[24px] border border-black/[0.05] bg-white/60 px-5 py-3.5 text-[11px] leading-relaxed text-ink-muted">
        <span className="inline-flex items-center gap-1.5"><Trophy className="h-3.5 w-3.5 text-amber-500" /> 排名数据来自只读视图，按所选周期实时聚合</span>
        <span className="inline-flex items-center gap-1.5"><Boxes className="h-3.5 w-3.5" /> 用户 Token 按任务发起人归因（`initiator` / `originator`）</span>
        <span className="inline-flex items-center gap-1.5"><MessageSquare className="h-3.5 w-3.5" /> Skill 覆盖 Token 为绑定 Agent 同期用量之和</span>
      </div>
    </div>
  );
}
