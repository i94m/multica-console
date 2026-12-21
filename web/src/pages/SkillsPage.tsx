import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, RefreshCw, Search, Sparkles } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatBytes, formatNumber, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";

const iconTones = [
  "from-brand-500 to-skyx text-white",
  "from-teal-500 to-emerald-300 text-white",
  "from-orange-500 to-amber-300 text-white",
  "from-violet-500 to-fuchsia-300 text-white",
  "from-rose-500 to-orange-300 text-white",
  "from-sky-500 to-cyan-300 text-white",
];

export default function SkillsPage() {
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const ws = useFetch<any>("/api/workspaces");
  const { data, loading, error, reload } = useFetch<any>(`/api/skills${buildQuery({ search, workspace_id: workspaceId })}`);
  const items = data?.items ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Skills"
        title="Skill"
        description="工作区技能库：主内容、附加文件与绑定的 Agent。"
        actions={
          <Button variant="secondary" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />

      <Card className="p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
            <Input className="h-9 border-transparent bg-black/[0.035] pl-9 text-xs hover:bg-black/[0.06] focus-visible:bg-white" placeholder="搜索名称 / 描述 / 工作区" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select value={workspaceId} onChange={(e) => setWorkspaceId(e.target.value)} className="h-9 w-auto min-w-[128px] border-transparent bg-black/[0.035] text-xs">
            <option value="">全部工作区</option>
            {ws.data?.items?.map((w: any) => (
              <option key={w.id} value={w.id}>{w.name}</option>
            ))}
          </Select>
          <span className="ml-auto rounded-full bg-black/[0.04] px-3 py-1.5 text-[11px] font-bold text-ink-muted">{items.length} 个 Skill</span>
        </div>
      </Card>

      {loading && !data ? (
        <LoadingBlock />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((s: any, idx: number) => (
            <Link
              key={s.id}
              to={`/skills/${s.id}`}
              className="group relative flex animate-fade-up flex-col overflow-hidden rounded-[28px] border border-black/[0.06] bg-white p-5 shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-lift"
              style={{ animationDelay: `${Math.min(idx, 12) * 35}ms` }}
            >
              <div className="pointer-events-none absolute -right-12 -top-12 h-32 w-32 rounded-full bg-brand-100/60 blur-2xl opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
              <div className="relative flex items-start justify-between gap-3">
                <div className={`flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br shadow-sm ${iconTones[idx % iconTones.length]}`}>
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-black/[0.04] px-2 py-1 font-mono text-[10px] font-semibold text-ink-muted">rev {s.revision}</span>
                  <span className="rounded-full bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-700">{s.version_count ?? 1} 版</span>
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.035] text-ink transition-all duration-300 group-hover:rotate-45 group-hover:bg-brand-500 group-hover:text-white">
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </div>

              <div className="relative mt-4">
                <div className="font-display text-[17px] font-extrabold tracking-[-0.025em] group-hover:text-brand-600">{s.name}</div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-ink-muted">
                  <span className="rounded-full bg-black/[0.035] px-2 py-0.5 font-semibold">{s.workspace_name}</span>
                  <span>{s.visibility}</span>
                </div>
                <p className="mt-2.5 line-clamp-2 min-h-[34px] text-xs leading-relaxed text-ink-muted">{s.description || "暂无描述"}</p>
              </div>

              <div className="relative mt-4 grid grid-cols-3 gap-2 border-t border-black/[0.05] pt-4 text-center">
                <div>
                  <div className="font-display text-base font-extrabold tabular-nums">{s.file_count}</div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-faint">文件</div>
                </div>
                <div>
                  <div className="font-display text-base font-extrabold tabular-nums">{s.agent_count}</div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-faint">Agent</div>
                </div>
                <div>
                  <div className="font-display text-base font-extrabold tabular-nums">{s.version_count ?? 1}</div>
                  <div className="text-[9px] font-bold uppercase tracking-[0.12em] text-ink-faint">版本</div>
                </div>
              </div>
              <div className="relative mt-3 flex items-center justify-between gap-2 text-[10px] text-ink-faint">
                <span className="truncate">创建者 {s.creator_name ?? "-"} · {formatNumber(s.line_count ?? 0)} 行 · {formatBytes(s.total_bytes ?? 0)}</span>
                <span className="shrink-0">更新于 {relativeTime(s.updated_at)}</span>
              </div>
            </Link>
          ))}
          {!items.length && (
            <div className="col-span-full flex flex-col items-center gap-2 rounded-[32px] border border-dashed border-black/10 bg-white/50 py-16 text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-white shadow-sm"><Sparkles className="h-4 w-4 text-ink-faint" /></div>
              <span className="text-sm text-ink-muted">没有匹配的 Skill</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
