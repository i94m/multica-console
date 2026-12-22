import { useState } from "react";
import { RefreshButton } from "@/components/RefreshButton";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUp, RefreshCw, Search, Sparkles } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { buildQuery } from "@/lib/api";
import { useSort, useSorted, type SortDir } from "@/lib/sort";
import { formatBytes, formatNumber, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { TONE_CLASS, toneFor } from "@/lib/tone";
import { useI18n } from "@/i18n";

const SKILL_SORT_GETTERS = {
  name: (s: any) => s.name,
  updated_at: (s: any) => s.updated_at,
  file_count: (s: any) => Number(s.file_count ?? 0),
  line_count: (s: any) => Number(s.line_count ?? 0),
  total_bytes: (s: any) => Number(s.total_bytes ?? 0),
  agent_count: (s: any) => Number(s.agent_count ?? 0),
  version_count: (s: any) => Number(s.version_count ?? 1),
  workspace_name: (s: any) => s.workspace_name,
};

const SKILL_SORT_DEFAULT_DIR = (key: string): SortDir => (key === "name" || key === "workspace_name" ? "asc" : "desc");

export default function SkillsPage() {
  const { t } = useI18n();
  const [search, setSearch] = useState("");
  const [workspaceId, setWorkspaceId] = useState("");
  const { sort, toggleSort } = useSort("updated_at", "desc");
  const ws = useFetch<any>("/api/workspaces");
  const { data, loading, error, reload } = useFetch<any>(`/api/skills${buildQuery({ search, workspace_id: workspaceId })}`);
  const items = data?.items ?? [];
  const sortedItems = useSorted(items, sort, SKILL_SORT_GETTERS);
  const sum = (k: string) => items.reduce((acc: number, s: any) => acc + (Number(s[k]) || 0), 0);
  const totalBindings = items.reduce((acc: number, s: any) => acc + (Number(s.enabled_agent_count ?? s.agent_count) || 0), 0);
  const totalVersions = items.reduce((acc: number, s: any) => acc + (Number(s.version_count ?? 1) || 1), 0);

  return (
    <div>
      <PageHeader
        index="07"
        eyebrow="SKILLS"
        suffix={t("{count} 个 Skill", { count: formatNumber(items.length) })}
        title={t("Skill")}
        description={t("工作区技能库：主内容、附加文件、版本与绑定的 Agent。")}
        actions={
          <RefreshButton loading={loading} error={error} onRefresh={reload} />
        }
      />

      <div className="filterbar">
        <span className="filter-label">
          <span className="tick" />
          {t("筛选")}
        </span>
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-faint" />
          <Input className="h-8 pl-8" aria-label={t("搜索 Skill")} placeholder={t("搜索名称 / 描述 / 工作区")} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={workspaceId || SELECT_ALL} onValueChange={(v) => setWorkspaceId(v === SELECT_ALL ? "" : v)}>
          <SelectTrigger className="h-8 w-[128px] rounded-[8px] text-[11.5px]">
            <SelectValue placeholder={t("全部工作区")} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={SELECT_ALL}>{t("全部工作区")}</SelectItem>
            {ws.data?.items?.map((w: any) => (
              <SelectItem key={w.id} value={w.id}>{w.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span className="sort-select">
          <Select
            value={sort.key}
            onValueChange={(v) => {
              if (v !== sort.key) toggleSort(v, SKILL_SORT_DEFAULT_DIR(v));
            }}
          >
            <SelectTrigger aria-label={t("排序字段")} className="h-8 w-[136px] rounded-[8px] text-[11.5px]">
              <SelectValue placeholder={t("排序字段")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="name">{t("名称")}</SelectItem>
              <SelectItem value="updated_at">{t("更新时间")}</SelectItem>
              <SelectItem value="file_count">{t("文件数")}</SelectItem>
              <SelectItem value="line_count">{t("行数")}</SelectItem>
              <SelectItem value="total_bytes">{t("内容体量")}</SelectItem>
              <SelectItem value="agent_count">{t("绑定 Agent")}</SelectItem>
              <SelectItem value="version_count">{t("版本数")}</SelectItem>
              <SelectItem value="workspace_name">{t("工作区")}</SelectItem>
            </SelectContent>
          </Select>
          <button
            type="button"
            className="sort-dir-btn"
            aria-label={sort.dir === "asc" ? t("升序") : t("降序")}
            title={`${t("排序方向")} · ${sort.dir === "asc" ? t("升序") : t("降序")}`}
            onClick={() => toggleSort(sort.key)}
          >
            {sort.dir === "asc" ? <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" /> : <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        </span>
        <span className="tag mono">{items.length} SKILLS</span>
      </div>

      <Ribbon>
        <RibbonCell label={t("SKILL 总数")} tone="cobalt" value={formatNumber(items.length)} sub={t("工作区技能库")} />
        <RibbonCell label={t("启用绑定")} tone="teal" value={formatNumber(totalBindings)} sub={t("被 Agent 启用的绑定次数")} />
        <RibbonCell label={t("版本总数")} tone="violet" value={formatNumber(totalVersions)} sub={t("各 Skill 版本数量之和")} />
        <RibbonCell label={t("内容体量")} tone="amber" value={formatBytes(sum("total_bytes"))} sub={<>{t("共")} <b>{formatNumber(sum("line_count"))}</b> {t("行内容")}</>} />
      </Ribbon>

      {loading && !data ? (
        <LoadingBlock label={t("正在加载数据...")} />
      ) : error && !data ? (
        <ErrorBlock message={error} onRetry={reload} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" style={{ marginTop: 20 }}>
          {sortedItems.map((s: any) => (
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
                  <span className="tag cobalt">{t("{count} 版", { count: s.version_count ?? 1 })}</span>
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
                <p className="line-clamp-2 break-words" style={{ marginTop: 10, height: "3.2em", fontSize: 11.5, lineHeight: 1.6, color: "var(--ink-muted)" }} title={s.description || t("暂无描述")}>{s.description || t("暂无描述")}</p>
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--line-soft)", gap: 8 }}>
                <div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{s.file_count}</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8, letterSpacing: ".1em", color: "var(--ink-faint)" }}>{t("文件")}</div>
                </div>
                <div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{s.enabled_agent_count ?? s.agent_count}/{s.agent_count}</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8, letterSpacing: ".1em", color: "var(--ink-faint)" }}>AGENT</div>
                </div>
                <div>
                  <div className="font-mono" style={{ fontSize: 14, fontWeight: 700 }}>{formatNumber(s.line_count ?? 0)}</div>
                  <div style={{ fontFamily: "var(--mono)", fontSize: 8, letterSpacing: ".1em", color: "var(--ink-faint)" }}>{t("行数")}</div>
                </div>
              </div>
              <div style={{ marginTop: 10, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, fontFamily: "var(--mono)", fontSize: 9, color: "var(--ink-faint)" }}>
                <span className="truncate">{s.creator_name ?? "-"} · {formatBytes(s.total_bytes ?? 0)}</span>
                <span className="shrink-0">{t("更新于 {time}", { time: relativeTime(s.updated_at) })}</span>
              </div>
            </Link>
          ))}
          {!sortedItems.length && (
            <div className="col-span-full rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">{t("没有匹配的 Skill")}</div>
          )}
        </div>
      )}

      <NoteStrip lead={t("说明")} items={[t("内容体量为主内容与附加文件之和。")]} />
      <PageFoot left="ATLAS / SKILLS" />
    </div>
  );
}
