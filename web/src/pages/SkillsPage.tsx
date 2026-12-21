import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, RefreshCw, Search, Sparkles } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { formatBytes, formatNumber, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { TONE_CLASS, toneFor } from "@/lib/tone";

export default function SkillsPage() {
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const ws = useFetch<any>("/api/workspaces");
  const { data, loading, error, reload } = useFetch<any>(`/api/skills${buildQuery({ search, workspace_id: workspaceId })}`);
  const items = data?.items ?? [];
  const sum = (k: string) => items.reduce((acc: number, s: any) => acc + (Number(s[k]) || 0), 0);
  const totalBindings = items.reduce((acc: number, s: any) => acc + (Number(s.enabled_agent_count ?? s.agent_count) || 0), 0);
  const totalVersions = items.reduce((acc: number, s: any) => acc + (Number(s.version_count ?? 1) || 1), 0);

  return (
    <div>
      <PageHeader
        index="07"
        eyebrow="SKILLS"
        suffix={`${items.length} 个 Skill`}
        title="Skill"
        description="工作区技能库：主内容、附加文件、版本与绑定的 Agent。"
        actions={
          <Button variant="secondary" size="icon" onClick={reload} title="刷新">
            <RefreshCw className="h-4 w-4" />
          </Button>
        }
      />

      <div className="filterbar">
        <span className="filter-label">
          <span className="tick" />
          筛选
        </span>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <Input className="!h-8 !rounded-[8px] !text-[11.5px] pl-8" placeholder="搜索名称 / 描述 / 工作区" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={workspaceId || SELECT_ALL} onValueChange={(v) => setWorkspaceId(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[128px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder="全部工作区" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SELECT_ALL}>全部工作区</SelectItem>
            {ws.data?.items?.map((w: any) => (
              <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="tag mono">{items.length} SKILLS</span>
      </div>

      <Ribbon>
        <RibbonCell label="SKILL 总数" tone="cobalt" value={formatNumber(items.length)} sub="工作区技能库（只读）" />
        <RibbonCell label="启用绑定" tone="teal" value={formatNumber(totalBindings)} sub="被 Agent 启用的绑定次数" />
        <RibbonCell label="版本总数" tone="violet" value={formatNumber(totalVersions)} sub="各 Skill 版本数量之和" />
        <RibbonCell label="内容体量" tone="amber" value={formatBytes(sum("total_bytes"))} sub={<>共 <b>{formatNumber(sum("line_count"))}</b> 行内容</>} />
      </Ribbon>

      {loading && !data ? (
        <LoadingBlock />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" style={{ marginTop: 20 }}>
          {items.map((s: any) => (
            <Link
              key={s.id}
              to={`/skills/${s.id}`}
              className="panel"
              style={{ display: "flex", flexDirection: "column", padding: 20, color: "inherit", textDecoration: "none", transition: "border-color .15s" }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
                <span className={`dir-tile ${TONE_CLASS[toneFor(s.name)]}`} style={{ width: 40, height: 40, borderRadius: 10, fontSize: 16 }}>
                  <Sparkles className="h-4 w-4" />
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <span className="tag mono">rev {s.revision}</span>
                  <span className="tag cobalt">{s.version_count ?? 1} 版</span>
                  <span className="dir-arrow" style={{ width: 28, height: 28 }}>
                    <ArrowRight />
                  </span>
                </div>
              </div>

              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 15, fontWeight: 800, letterSpacing: "-.025em" }}>{s.name}</div>
                <div style={{ marginTop: 5, display: "flex", alignItems: "center", gap: 8, fontSize: 10.5, color: "var(--ink-muted)" }}>
                  <span className="tag" style={{ height: 20 }}>{s.workspace_name}</span>
                  <span className="font-mono text-[9.5px]">{s.visibility}</span>
                </div>
                <p style={{ marginTop: 10, minHeight: 34, fontSize: 11.5, lineHeight: 1.6, color: "var(--ink-muted)" }}>{s.description || "暂无描述"}</p>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--line-soft)", gap: 8 }}>
                <div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{s.file_count}</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8, letterSpacing: ".1em", color: "var(--ink-faint)" }}>文件</div>
                </div>
                <div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{s.enabled_agent_count ?? s.agent_count}/{s.agent_count}</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8, letterSpacing: ".1em", color: "var(--ink-faint)" }}>AGENT</div>
                </div>
                <div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{formatNumber(s.line_count ?? 0)}</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8, letterSpacing: ".1em", color: "var(--ink-faint)" }}>行数</div>
                </div>
              </div>
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontFamily: "var(--mono)", fontSize: 9, color: "var(--ink-faint)" }}>
                <span className="truncate">{s.creator_name ?? "-"} · {formatBytes(s.total_bytes ?? 0)}</span>
                <span className="shrink-0">更新于 {relativeTime(s.updated_at)}</span>
              </div>
            </Link>
          ))}
          {!items.length && (
            <div className="col-span-full rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">没有匹配的 Skill</div>
          )}
        </div>
      )}

      <NoteStrip lead="说明" items={["Skill 列表为只读资产视图：主内容、附加文件、版本与绑定 Agent 均来自只读视图。", "内容体量为主内容与附加文件之和。"]} />
      <PageFoot left="ATLAS / SKILLS" right="READ ONLY" />
    </div>
  );
}
