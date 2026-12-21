import { Link, useParams } from "react-router-dom";
import { FileText, RefreshCw, Sparkles } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatBytes, formatDate, formatNumber, relativeTime } from "@/lib/format";
import { Breadcrumb, ErrorBlock, LoadingBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/Avatar";
import { NoteStrip, PageFoot } from "@/components/atlas";
import { TONE_CLASS, toneFor } from "@/lib/tone";

export default function SkillDetailPage() {
  const { id } = useParams();
  const { data, loading, error, reload } = useFetch<any>(`/api/skills/${id}`);
  if (loading && !data) return <LoadingBlock />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  if (!data) return null;
  const { skill: s, files, agents } = data;
  const tone = toneFor(s.name);

  return (
    <div>
      <Breadcrumb items={[{ label: "Skill", to: "/skills" }, { label: s.name }]} />

      <section className="masthead animate-fade-up">
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16, minWidth: 0 }}>
          <div className={`dir-tile ${TONE_CLASS[tone]}`} style={{ width: 52, height: 52, fontSize: 21, borderRadius: 13 }}>
            <Sparkles className="h-5 w-5" />
          </div>
          <div style={{ minWidth: 0 }}>
            <div className="eyebrow">
              <span className="idx">07</span>
              <span className="sep">/</span>
              <span>SKILL</span>
              <span className="sep">·</span>
              <span>rev {s.revision}</span>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <h1 style={{ marginTop: 8 }}>{s.name}</h1>
              <Badge variant="outline">{s.visibility}</Badge>
            </div>
            <div className="chips" style={{ marginTop: 10 }}>
              <span>
                工作区 <Link to={`/workspaces/${s.workspace_id}`} className="link-quiet"><em>{s.workspace_name}</em></Link>
              </span>
              <span>版本 <em>{s.version_count ?? 1}</em></span>
              <span>文件 <em>{s.file_count}</em></span>
              <span>体量 <em>{formatBytes(s.total_bytes ?? 0)}</em></span>
              <span>创建者 <em>{s.creator_name ?? "-"}</em></span>
              <span>更新于 <em>{relativeTime(s.updated_at)}</em></span>
            </div>
            {s.description && <p>{s.description}</p>}
          </div>
        </div>
        <div className="actions">
          <Button variant="secondary" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </section>

      <div className="grid grid-cols-12 gap-4">
        <div className="col-span-12 space-y-4 lg:col-span-8">
          <div className="overflow-hidden rounded-[16px] border border-line bg-surface shadow-panel">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", background: "var(--paper)", borderBottom: "1px solid var(--line)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ width: 10, height: 10, borderRadius: 999, background: "#ff5f57", display: "block" }} />
                <span style={{ width: 10, height: 10, borderRadius: 999, background: "#febc2e", display: "block" }} />
                <span style={{ width: 10, height: 10, borderRadius: 999, background: "#28c840", display: "block" }} />
              </div>
              <div className="tag mono" style={{ letterSpacing: ".04em" }}>SKILL.md</div>
              <span style={{ fontFamily: "var(--mono)", fontSize: 9.5, color: "var(--ink-faint)" }}>
                {s.file_count} 个附加文件 · {formatBytes(s.total_bytes ?? 0)}
              </span>
            </div>
            <pre style={{ margin: 0, maxHeight: 560, overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word", padding: "18px 22px", background: "var(--surface)", fontFamily: "var(--mono)", fontSize: 11.5, lineHeight: 1.85, color: "var(--ink-soft)" }} className="scrollbar-thin">
{s.content || "（无内容）"}
            </pre>
          </div>

          {files?.length > 0 && (
            <div>
              <h2 style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12, fontSize: 13, fontWeight: 750 }}>
                <FileText className="h-4 w-4 text-ink-muted" /> 附加文件 <span className="tag mono">{files.length}</span>
              </h2>
              <div className="space-y-4">
                {files.map((f: any) => (
                  <div key={f.id} className="overflow-hidden rounded-[16px] border border-line bg-surface shadow-panel">
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 18px", background: "var(--paper)", borderBottom: "1px solid var(--line)" }}>
                      <span style={{ fontFamily: "var(--mono)", fontSize: 11, fontWeight: 700, color: "var(--ink-soft)" }}>{f.path}</span>
                      <span style={{ fontFamily: "var(--mono)", fontSize: 9.5, color: "var(--ink-faint)" }}>{formatDate(f.updated_at)}</span>
                    </div>
                    <pre style={{ margin: 0, maxHeight: 320, overflow: "auto", whiteSpace: "pre-wrap", wordBreak: "break-word", padding: "16px 20px", background: "var(--surface)", fontFamily: "var(--mono)", fontSize: 11, lineHeight: 1.8, color: "var(--ink-soft)" }} className="scrollbar-thin">
{f.content || "（空文件）"}
                    </pre>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="col-span-12 space-y-4 lg:col-span-4">
          <div className="panel panel-pad">
            <div className="panel-head" style={{ marginBottom: 8 }}>
              <div className="panel-title">基本信息</div>
              <span className="tag mono">META</span>
            </div>
            <div className="sys-list">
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
                <div key={k} className="sys-row">
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
          </div>

          <div className="panel panel-pad">
            <div className="panel-head" style={{ marginBottom: 8 }}>
              <div className="panel-title">绑定 Agent</div>
              <span className="tag mono">{agents?.length ?? 0}</span>
            </div>
            <div>
              {agents?.map((a: any, i: number) => (
                <Link
                  key={a.id}
                  to={`/agents/${a.id}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "9px 0",
                    borderTop: i === 0 ? 0 : "1px solid var(--line-soft)",
                    color: "inherit",
                    textDecoration: "none",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
                    <Avatar name={a.name} size="xs" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.name}</div>
                      {a.archived_at && <div style={{ fontFamily: "var(--mono)", fontSize: 8.5, color: "var(--ink-faint)" }}>已归档</div>}
                    </div>
                  </div>
                  <Badge variant={a.enabled ? "success" : "secondary"}>{a.enabled ? "启用" : "禁用"}</Badge>
                </Link>
              ))}
              {!agents?.length && <p style={{ padding: "20px 0", textAlign: "center", fontSize: 11, color: "var(--ink-muted)" }}>未绑定 Agent</p>}
            </div>
          </div>
        </div>
      </div>

      <NoteStrip lead="说明" items={["Skill 内容与文件来自只读视图，代码面板为只读展示。", "绑定 Agent 的启用状态由 Multica 维护。"]} />
      <PageFoot left="ATLAS / SKILL" right="READ ONLY" />
    </div>
  );
}
