import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, Search } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatNumber, formatPercent, formatTokens, formatUSD, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ClientTypeBadge } from "@/components/StatusBadge";
import { Avatar } from "@/components/Avatar";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";

export default function UsersPage() {
  const { data, loading, error, reload } = useFetch<any>("/api/users");
  const [search, setSearch] = useState("");

  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;

  const all = data?.items ?? [];
  const items = all.filter((u: any) => {
    if (!search) return true;
    const s = search.toLowerCase();
    return u.name?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s);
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
        suffix={`${all.length} 位用户`}
        title="用户"
        description="实例内的全部用户、工作区成员关系与活跃情况（只读）。"
        actions={
          <>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
              <Input className="w-[210px] pl-8" placeholder="搜索姓名或邮箱" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Button variant="secondary" size="icon" onClick={reload} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </>
        }
      />

      <Ribbon>
        <RibbonCell label="用户" tone="cobalt" value={formatNumber(all.length)} sub={<>实例内全部注册账号 · <b>{active}</b> 人近 30 天活跃</>} />
        <RibbonCell label="30 天发起任务" tone="teal" value={formatNumber(totalTasks)} sub={totalTasks > 0 ? <>成功率 <span className="ok">{formatPercent(completed / Math.max(1, totalTasks), 1)}</span></> : "暂无任务"} />
        <RibbonCell label="30 天 TOKEN" tone="amber" value={formatTokens(sum("tokens_30d"))} sub={<>估算成本 <b>{formatUSD(sum("cost_usd_30d"))}</b></>} />
        <RibbonCell label="工作区成员关系" tone="violet" value={formatNumber(all.reduce((acc: number, u: any) => acc + (u.workspaces?.length ?? 0), 0))} sub="成员与角色由 Multica 上游维护" />
      </Ribbon>

      <section className="panel" style={{ marginTop: 20 }}>
        <div className="dir-head">
          <span>用户</span>
          <span>活跃</span>
          <span>30 天任务</span>
          <span>30 天 TOKEN</span>
          <span>协作</span>
          <span>客户端</span>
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
                    <span className="text-[10px] text-ink-faint">未加入任何工作区</span>
                  )}
                </div>
              </div>
            </div>
            <div className="dir-metric">
              <div className="k">活跃</div>
              <div className="v">{formatNumber(u.active_days_30d ?? 0)} <small>天</small></div>
              <div className="s">
                {u.last_active_at ? `${relativeTime(u.last_active_at)}活跃` : "暂无活跃"} · 注册于 {formatDate(u.created_at)}
              </div>
            </div>
            <div className="dir-metric">
              <div className="k">30 天任务</div>
              <div className="v">{formatNumber(u.tasks_30d)}</div>
              <div className="s">成功率 {formatPercent(u.success_rate_30d ?? 0, 1)}</div>
            </div>
            <div className="dir-metric">
              <div className="k">Token 用量</div>
              <div className="v">{formatTokens(u.tokens_30d)}</div>
              <div className="s">成本 {formatUSD(u.cost_usd_30d)}</div>
            </div>
            <div className="dir-metric">
              <div className="k">协作</div>
              <div className="v">评论 {formatNumber(u.comments_30d)}</div>
              <div className="s">Issue {formatNumber(u.issues_created_30d)} · 文档 {formatNumber(u.docs_30d)}</div>
            </div>
            <div className="dir-metric">
              <div className="k">客户端</div>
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
          <div className="m-4 rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">没有匹配的用户</div>
        )}
      </section>

      <NoteStrip
        lead="只读"
        items={["账号注册与删除由 Multica 上游流程处理，控制台不提供用户修改操作。", "用户 Token 按任务发起人归因。"]}
      />
      <PageFoot left="ATLAS / DIRECTORY · 用户" right="READ ONLY" />
    </div>
  );
}
