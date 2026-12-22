import { useState } from "react";
import { RefreshButton } from "@/components/RefreshButton";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, Search } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ClientTypeBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { useI18n } from "@/i18n";

export default function UsersPage() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useFetch<any>("/api/users");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("activity");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const all = data?.items ?? [];
  const items = all.filter((u: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return u.name?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s);
  }).sort((a: any, b: any) => {
    const lastActive = (u: any) => Date.parse(u.last_active_at ?? "") || 0;
    if (sort === "client") {
      const clientRank = (u: any) => u.last_client_type === "desktop" ? 0 : u.last_client_type === "web" ? 1 : 2;
      return clientRank(a) - clientRank(b) || lastActive(b) - lastActive(a) || String(a.id).localeCompare(String(b.id));
    }
    const metric = sort === "tokens" ? "tokens_30d" : "active_days_30d";
    const difference = (Number(b[metric]) || 0) - (Number(a[metric]) || 0);
    return difference || lastActive(b) - lastActive(a) || String(a.id).localeCompare(String(b.id));
  });
  const sum = (k: string) => all.reduce((acc: number, u: any) => acc + (Number(u[k]) || 0), 0);
  const active = all.filter((u: any) => u.last_active_at && Date.now() - new Date(u.last_active_at).getTime() < 30 * 86400000).length;
  const totalTasks = sum("tasks_30d");
  const completed = all.reduce((acc: number, u: any) => acc + (Number(u.completed_30d) || 0), 0);

  return (
    <div>
      <PageHeader
        index="05"
        eyebrow="USERS"
        suffix={t("{count} 位用户", { count: formatNumber(all.length) })}
        title={t("用户")}
        description={t("实例内的全部用户、工作区成员关系与活跃情况。")}
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input className="w-[210px] pl-8" aria-label={t("搜索用户")} placeholder={t("搜索姓名或邮箱")} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={sort} onValueChange={setSort}>
              <SelectTrigger className="w-[180px]" aria-label={t("用户排序")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="activity">{t("活跃度从高到低")}</SelectItem>
                <SelectItem value="tokens">{t("Token 用量从高到低")}</SelectItem>
                <SelectItem value="client">{t("客户端：桌面端优先")}</SelectItem>
              </SelectContent>
            </Select>
            <RefreshButton loading={loading} error={error} onRefresh={reload} />
          </>
        }
      />

      <Ribbon>
        <RibbonCell label={t("用户")} tone="cobalt" value={formatNumber(all.length)} sub={<>{t("实例内全部注册账号")} · <b>{active}</b> {t("人近 30 天活跃")}</>} />
        <RibbonCell label={t("30 天发起任务")} tone="teal" value={formatNumber(totalTasks)} sub={totalTasks > 0 ? <>{t("成功率")} <span className="ok">{formatPercent(completed / Math.max(1, totalTasks), 1)}</span></> : t("暂无任务")} />
        <RibbonCell label={t("30 天 TOKEN")} tone="amber" value={formatTokens(sum("tokens_30d"))} sub={<>{t("估算成本")} <b>{formatUSD(sum("cost_usd_30d"))}</b></>} />
        <RibbonCell label={t("工作区成员关系")} tone="violet" value={formatNumber(all.reduce((acc: number, u: any) => acc + (u.workspaces?.length ?? 0), 0))} sub={t("成员与角色由 Multica 上游维护")} />
      </Ribbon>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="dir-head">
          <span>{t("用户")}</span>
          <span>{t("活跃")}</span>
          <span>{t("30 天任务")}</span>
          <span>{t("30 天 TOKEN")}</span>
          <span>{t("协作")}</span>
          <span>{t("客户端")}</span>
          <span />
        </div>
        {items.map((u: any) => (
          <Link key={u.id} to={`/users/${u.id}`} className="dir-row">
            <div className="dir-id">
              <Avatar name={u.name} size="lg" status={u.last_active_at && Date.now() - new Date(u.last_active_at).getTime() < 86400000 ? "online" : "offline"} />
              <div style={{ minWidth: 0 }}>
                <div className="dir-name">{u.name}</div>
                <div className="dir-meta">
                  <span>{u.email}</span>
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 6px", marginTop: 5 }}>
                  {u.workspaces?.length ? (
                    u.workspaces.map((w: any) => (
                      <span key={w.workspace_id} className="tag" style={{ height: 20 }}>
                        {w.workspace_name} <span style={{ color: "var(--ink-faint)" }}>· {w.role}</span>
                      </span>
                    ))
                  ) : (
                    <span className="text-[10px] text-ink-faint">{t("未加入任何工作区")}</span>
                  )}
                </div>
              </div>
            </div>
            <div className="dir-metric">
              <div className="k">{t("活跃")}</div>
              <div className="v">{formatNumber(u.active_days_30d ?? 0)} <small>{t("天")}</small></div>
              <div className="s">
                {u.last_active_at ? t("{time}活跃", { time: relativeTime(u.last_active_at) }) : t("暂无活跃")} · {t("注册于 {date}", { date: formatDate(u.created_at) })}
              </div>
            </div>
            <div className="dir-metric">
              <div className="k">{t("30 天任务")}</div>
              <div className="v">{formatNumber(u.tasks_30d)}</div>
              <div className="s">{t("成功率 {value}", { value: formatPercent(u.success_rate_30d ?? 0, 1) })}</div>
            </div>
            <div className="dir-metric">
              <div className="k">{t("Token 用量")}</div>
              <div className="v">{formatTokens(u.tokens_30d)}</div>
              <div className="s">{t("成本 {value}", { value: formatUSD(u.cost_usd_30d) })}</div>
            </div>
            <div className="dir-metric">
              <div className="k">{t("协作")}</div>
              <div className="v">{t("评论 {count}", { count: formatNumber(u.comments_30d) })}</div>
              <div className="s">{t("Issue {issues} · 文档 {docs}", { issues: formatNumber(u.issues_created_30d), docs: formatNumber(u.docs_30d) })}</div>
            </div>
            <div className="dir-metric">
              <div className="k">{t("客户端")}</div>
              <div style={{ marginTop: 5, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
                {u.last_client_type && <ClientTypeBadge type={u.last_client_type} />}
                <span className="font-mono text-[10px] text-ink-muted">{u.last_client_version ?? "-"}</span>
              </div>
              <div className="s">{u.last_os ?? "—"}</div>
            </div>
            <div className="dir-arrow">
              <ArrowRight />
            </div>
          </Link>
        ))}
        {!items.length && (
          <div className="m-4 rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">{t("没有匹配的用户")}</div>
        )}
      </section>

      <NoteStrip lead={t("说明")} items={[t("活跃度按近 30 天活跃天数排序，同天数按最近活跃时间排序。"), t("Token 排序使用近 30 天用量，按任务发起人归因。"), t("客户端按最近使用的桌面端、Web、其他或未知排序，同类按最近活跃时间排序。")]} />
      <PageFoot left={t("ATLAS / DIRECTORY · 用户")} />
    </div>
  );
}
