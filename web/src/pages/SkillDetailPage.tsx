import { Link, useParams } from "react-router-dom";
import { FileText, RefreshCw, Sparkles } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatBytes, formatDate, formatNumber, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/Avatar";

export default function SkillDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/skills/${id}`);
  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { skill: s, files, agents } = data;

  return (
    <div className="space-y-5">
      <Breadcrumb items={[{ label: "Skill", to: "/skills" }, { label: s.name }]} />

      <div className="relative animate-fade-up overflow-hidden rounded-[32px] border border-black/[0.06] bg-white shadow-soft">
        <div className="relative overflow-hidden bg-gradient-to-br from-brand-100 via-white to-teal-50 px-6 pb-10 pt-7 md:px-8">
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full bg-teal-300/30 blur-3xl" />
            <div className="absolute right-20 top-2 h-36 w-36 rounded-full border border-black/[0.05]" />
            <div className="grain absolute inset-0 opacity-40" />
          </div>
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-[22px] bg-gradient-to-br from-brand-500 via-violet-500 to-skyx text-white shadow-lg">
                <Sparkles className="h-7 w-7" />
              </div>
              <div>
                <h1 className="font-display text-[30px] font-extrabold leading-tight tracking-[-0.04em] md:text-[34px]">{s.name}</h1>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                  <Link to={`/workspaces/${s.workspace_id}`} className="rounded-full bg-white/80 px-2.5 py-1 font-semibold text-ink-soft hover:text-brand-600">{s.workspace_name}</Link>
                  <Badge variant="outline">{s.visibility}</Badge>
                  <span className="rounded-full bg-white/80 px-2.5 py-1 font-mono text-[11px] font-semibold">rev {s.revision}</span>
                  <span className="rounded-full bg-white/80 px-2.5 py-1 font-semibold">{s.version_count ?? 1} 个版本</span>
                  <span className="rounded-full bg-white/80 px-2.5 py-1 font-semibold">{formatBytes(s.total_bytes ?? 0)}</span>
                  <span>创建者 {s.creator_name ?? "-"}</span>
                  <span>· 更新于 {relativeTime(s.updated_at)}</span>
                </div>
                {s.description && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-soft">{s.description}</p>}
              </div>
            </div>
            <Button variant="secondary" size="icon" onClick={reload} title="刷新">
              <RefreshCw className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 space-y-4 lg:col-span-8">
          <div className="overflow-hidden rounded-[28px] border border-black/[0.06] bg-white shadow-soft">
            <div className="flex items-center justify-between border-b border-black/[0.06] bg-[#FAFAF7] px-5 py-3.5">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              </div>
              <div className="rounded-full bg-black/[0.045] px-3 py-1 font-mono text-[10px] font-semibold text-ink-soft">SKILL.md</div>
              <span className="text-[10px] text-ink-faint">{s.file_count} 个附加文件 · {formatBytes(s.total_bytes ?? 0)}</span>
            </div>
            <pre className="max-h-[560px] overflow-auto whitespace-pre-wrap break-words bg-white p-6 font-mono text-xs leading-relaxed text-ink-soft scrollbar-thin">
{s.content || "（无内容）"}
            </pre>
          </div>

          {files?.length > 0 && (
            <div>
              <h2 className="mb-3 flex items-center gap-2 px-1 text-sm font-bold text-ink">
                <FileText className="h-4 w-4 text-ink-muted" /> 附加文件 <span className="rounded-full bg-black/[0.05] px-2 py-0.5 text-[10px] font-bold text-ink-muted">{files.length}</span>
              </h2>
              <div className="space-y-4">
                {files.map((f: any) => (
                  <div key={f.id} className="overflow-hidden rounded-[24px] border border-black/[0.06] bg-white shadow-soft">
                    <div className="flex items-center justify-between border-b border-black/[0.05] px-5 py-3">
                      <span className="font-mono text-xs font-bold text-ink-soft">{f.path}</span>
                      <span className="text-[10px] text-ink-faint">{formatDate(f.updated_at)}</span>
                    </div>
                    <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words bg-black/[0.018] p-5 font-mono text-xs leading-relaxed text-ink-soft scrollbar-thin">
{f.content || "（空文件）"}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="col-span-12 space-y-4 lg:col-span-4">
          <Card className="p-6">
            <h3 className="font-display text-lg font-bold tracking-[-0.025em]">基本信息</h3>
            <div className="mt-4 space-y-3 text-xs">
              {[
                ["可见性", s.visibility],
                ["版本", `rev ${s.revision}`],
                ["创建者", s.creator_name ?? "-"],
                ["创建时间", formatDate(s.created_at)],
                ["更新时间", formatDate(s.updated_at)],
                ["文件数", String(s.file_count)],
                ["绑定 Agent", `${s.enabled_agent_count ?? s.agent_count}/${s.agent_count}`],
                ["版本数", String(s.version_count ?? 1)],
                ["内容行数", formatNumber(s.line_count ?? 0)],
                ["主内容", formatBytes(s.content_bytes ?? 0)],
                ["附件大小", formatBytes(s.files_bytes ?? 0)],
                ["总大小", formatBytes(s.total_bytes ?? 0)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="text-ink-muted">{k}</span>
                  <span className="font-semibold text-ink-soft">{v}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold tracking-[-0.025em]">绑定 Agent</h3>
              <span className="rounded-full bg-black/[0.04] px-2.5 py-1 text-[10px] font-bold text-ink-muted">{agents?.length ?? 0}</span>
            </div>
            <div className="mt-4 space-y-2">
              {agents?.map((a: any) => (
                <Link key={a.id} to={`/agents/${a.id}`} className="group flex items-center justify-between gap-3 rounded-2xl bg-black/[0.022] px-3 py-2.5 transition hover:bg-brand-50">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Avatar name={a.name} size="xs" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold group-hover:text-brand-700">{a.name}</div>
                      {a.archived_at && <div className="text-[10px] text-ink-faint">已归档</div>}
                    </div>
                  </div>
                  <Badge variant={a.enabled ? "success" : "secondary"}>{a.enabled ? "启用" : "禁用"}</Badge>
                </Link>
              ))}
              {!agents?.length && <p className="py-6 text-center text-xs text-ink-muted">未绑定 Agent</p>}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
