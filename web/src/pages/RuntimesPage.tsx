import { useState } from "react";
import { RefreshButton } from "@/components/RefreshButton";
import { Link } from "react-router-dom";
import { RefreshCw, Server } from "lucide-react";
import { useFetch } from "@/lib/useFetch";
import { formatDate, formatNumber, formatTokens, relativeTime } from "@/lib/format";
import { PageHeader, LoadingBlock, ErrorBlock } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SELECT_ALL } from "@/components/ui/select";
import { StatusBadge } from "@/components/StatusBadge";
import { NoteStrip, PageFoot, Ribbon, RibbonCell } from "@/components/atlas";
import { SortableHeader } from "@/components/SortableHeader";
import { useSort, useSorted } from "@/lib/sort";
import { ICO_CLASS, TONE_CLASS, TONE_VAR, type Tone } from "@/lib/tone";
import { useI18n } from "@/i18n";

const providerTone: Record<string, Tone> = {
  opencode: "cobalt",
  claude: "amber",
  codex: "teal",
  zcode: "violet",
  hermes: "sky",
  openclaw: "rose",
};

const RUNTIME_SORT_GETTERS = {
  name: (r: any) => r.custom_name || r.name,
  provider: (r: any) => r.provider,
  device_info: (r: any) => r.device_info,
  owner_name: (r: any) => r.owner_name,
  tasks_30d: (r: any) => r.tasks_30d ?? 0,
  tokens_30d: (r: any) => r.tokens_30d ?? 0,
  last_seen_at: (r: any) => (r.last_seen_at ? Date.parse(r.last_seen_at) : null),
};

export default function RuntimesPage() {
  const { t } = useI18n();
  const { data, loading, error, reload } = useFetch<any>("/api/runtimes");
  const sys = useFetch<any>("/api/system");
  const [statusFilter, setStatusFilter] = useState("");
  const { sort, toggleSort } = useSort("last_seen_at", "desc");
  const all = data?.items ?? [];
  const filtered = all.filter((r: any) => !statusFilter || r.status === statusFilter);
  const items = useSorted(filtered, sort, RUNTIME_SORT_GETTERS);

  if (loading && !data) return <LoadingBlock label={t("正在加载数据...")} />;
  if (error && !data) return <ErrorBlock message={error} onRetry={reload} />;
  const online = all.filter((r: any) => r.status === "online").length;
  const total = all.length;
  const providers = [...new Set(all.map((r: any) => r.provider))] as string[];
  const providerCounts = providers
    .map((p) => ({ name: p, count: all.filter((r: any) => r.provider === p).length }))
    .sort((a, b) => b.count - a.count);
  const maxProvider = Math.max(1, ...providerCounts.map((p) => p.count));
  const dbSize = ((sys.data?.db_size_bytes ?? 0) / 1024 / 1024 / 1024).toFixed(2);

  return (
    <div>
      <PageHeader
        index="08"
        eyebrow="RUNTIMES"
        suffix={t("{count} 个 Runtime", { count: formatNumber(total) })}
        title={t("运行时")}
        description={t("Agent 运行节点（Runtime）的在线状态、Provider 分布与最近心跳。")}
        actions={
          <>
            <Select value={statusFilter || SELECT_ALL} onValueChange={(v) => setStatusFilter(v === SELECT_ALL ? "" : v)}>
              <SelectTrigger className="w-[108px]">
                <SelectValue placeholder={t("全部状态")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={SELECT_ALL}>{t("全部状态")}</SelectItem>
                <SelectItem value="online">{t("在线")}</SelectItem>
                <SelectItem value="offline">{t("离线")}</SelectItem>
              </SelectContent>
            </Select>
            <RefreshButton loading={loading || sys.loading} error={error || sys.error} onRefresh={() => { reload(); sys.reload(); }} />
          </>
        }
      />

      <Ribbon>
        <RibbonCell label={t("RUNTIME 总数")} tone="cobalt" value={formatNumber(total)} sub={<><b>{providers.length}</b> {t("种 Provider")}</>} />
        <RibbonCell label={t("在线")} tone="teal" value={formatNumber(online)} meter={total ? online / total : 0} sub={<>{t("在线率")} <span className="ok">{total ? `${((online / total) * 100).toFixed(0)}%` : "-"}</span></>} />
        <RibbonCell label={t("离线")} tone="amber" value={formatNumber(total - online)} sub={t("长时间离线可考虑清理")} />
        <RibbonCell
          label={t("用量汇总状态")}
          tone="violet"
          value={sys.data?.rollup?.watermark_at ? relativeTime(sys.data.rollup.watermark_at) : "-"}
          sub={<>{t("数据库")} <b>{dbSize} GB</b> · {t("延迟")} <b>{sys.data?.db_latency_ms ?? "-"} ms</b></>}
        />
      </Ribbon>

      <section className="row">
        <div className="col-5" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="panel panel-pad">
            <div className="panel-head" style={{ marginBottom: 12 }}>
              <div>
                <div className="panel-title">{t("Provider 分布")}</div>
                <div className="panel-sub">{t("按 Runtime 数量统计")}</div>
              </div>
              <span className="tag mono">{t("{count} 种", { count: providers.length })}</span>
            </div>
            <div className="space-y-3.5">
              {providerCounts.map((p) => {
                const tone = providerTone[p.name] ?? "cobalt";
                return (
                  <div key={p.name}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 6 }}>
                      <span className={`tag ${TONE_CLASS[tone]}`} style={{ borderColor: "transparent" }}>{p.name}</span>
                      <span className="font-mono text-[11px] font-semibold">{p.count}</span>
                    </div>
                    <div className="dir-progress" style={{ marginTop: 0 }}>
                      <b style={{ width: `${(p.count / maxProvider) * 100}%`, background: TONE_VAR[tone] }} />
                    </div>
                  </div>
                );
              })}
              {!providerCounts.length && <p className="py-8 text-center text-xs text-ink-muted">{t("暂无 Runtime")}</p>}
            </div>
          </div>

          <div className="panel panel-pad">
            <div className="panel-head" style={{ marginBottom: 8 }}>
              <div>
                <div className="panel-title">{t("系统信息")}</div>
                <div className="panel-sub">{t("运行镜像与数据库连接状态")}</div>
              </div>
              <span className="sys-status"><i /> {t("运行正常")}</span>
            </div>
            <div className="sys-list">
              <div className="sys-row"><span>{t("Multica 版本")}</span><b>{sys.data?.version ?? "-"}</b></div>
              <div className="sys-row"><span>{t("数据库大小")}</span><b>{dbSize} GB</b></div>
              <div className="sys-row"><span>{t("数据库延迟")}</span><b>{sys.data?.db_latency_ms ?? "-"} ms</b></div>
              <div className="sys-row">
                <span>{t("上次汇总")}</span>
                <b>{sys.data?.rollup?.last_run_finished_at ? relativeTime(sys.data.rollup.last_run_finished_at) : "-"}</b>
              </div>
              {sys.data?.rollup?.last_error && (
                <div className="sys-row" style={{ color: "var(--danger)" }}>
                  <span>{t("汇总报错")}</span>
                  <b className="truncate" style={{ color: "var(--danger)" }}>{sys.data.rollup.last_error}</b>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="panel col-7" style={{ overflow: "hidden" }}>
          <div className="panel-head" style={{ margin: 0, padding: "20px 24px 12px" }}>
            <div>
              <div className="panel-title">{t("全部 Runtime")}</div>
              <div className="panel-sub">{t("在线状态、Provider、设备与最近心跳")}</div>
            </div>
            <span className="tag mono">{t("{count} 条", { count: items.length })}</span>
          </div>
          <div className="dir-head rt-head">
            <SortableHeader label="Runtime" sortKey="name" sort={sort} onToggle={toggleSort} defaultDir="asc" />
            <SortableHeader label={t("Provider · 模式")} sortKey="provider" sort={sort} onToggle={toggleSort} defaultDir="asc" />
            <SortableHeader label={t("设备")} sortKey="device_info" sort={sort} onToggle={toggleSort} defaultDir="asc" />
            <SortableHeader label="Owner" sortKey="owner_name" sort={sort} onToggle={toggleSort} defaultDir="asc" />
            <div style={{ textAlign: "right" }}>
              <SortableHeader label={t("30 天任务")} sortKey="tasks_30d" sort={sort} onToggle={toggleSort} defaultDir="desc" align="right" />
            </div>
            <div style={{ textAlign: "right" }}>
              <SortableHeader label="Token" sortKey="tokens_30d" sort={sort} onToggle={toggleSort} defaultDir="desc" align="right" />
            </div>
            <div style={{ textAlign: "right" }}>
              <SortableHeader label={t("心跳")} sortKey="last_seen_at" sort={sort} onToggle={toggleSort} defaultDir="desc" align="right" />
            </div>
          </div>
          <div style={{ maxHeight: 720, overflow: "auto" }} className="scrollbar-thin">
            {items.map((r: any) => {
              const tone = providerTone[r.provider] ?? "cobalt";
              return (
                <div
                  key={r.id}
                  className="dir-row rt-row"
                >
                  <div className="dir-id" style={{ gap: 10 }}>
                    <span className={`dir-tile ${ICO_CLASS[tone]}`} style={{ width: 36, height: 36, borderRadius: 9, fontSize: 13 }}>
                      <Server className="h-4 w-4" />
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span style={{ fontSize: 12.5, fontWeight: 750, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {r.custom_name || r.name}
                        </span>
                        <StatusBadge status={r.status} />
                      </div>
                      <div className="dir-meta" style={{ marginTop: 3 }}>
                        <Link to={`/workspaces/${r.workspace_id}`} className="link-quiet" style={{ fontSize: 9.5 }}>{r.workspace_name}</Link>
                        <span>{r.id.slice(0, 8)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="dir-metric">
                    <span className={`tag ${TONE_CLASS[tone]}`} style={{ borderColor: "transparent" }}>{r.provider}</span>
                    <div className="s" style={{ marginTop: 4 }}>{r.runtime_mode}</div>
                  </div>
                  <div className="dir-metric">
                    <div className="s" style={{ marginTop: 0, whiteSpace: "normal", lineHeight: 1.45 }} title={r.device_info ?? ""}>{r.device_info || "—"}</div>
                    <div className="s" style={{ fontFamily: "var(--mono)" }}>{t("创建于 {date}", { date: formatDate(r.created_at) })}</div>
                  </div>
                  <div className="dir-metric">
                    <div className="s" style={{ marginTop: 0, color: "var(--ink-soft)", fontWeight: 600 }}>{r.owner_name ?? "—"}</div>
                  </div>
                  <div className="dir-metric" style={{ textAlign: "right" }}>
                    <div className="v" style={{ fontSize: 12 }}>{formatNumber(r.tasks_30d)}</div>
                  </div>
                  <div className="dir-metric" style={{ textAlign: "right" }}>
                    <div className="v" style={{ fontSize: 11.5 }}>{formatTokens(r.tokens_30d)}</div>
                  </div>
                  <div className="dir-metric" style={{ textAlign: "right" }}>
                    <div style={{ display: "inline-flex", alignItems: "center", gap: 5, fontFamily: "var(--mono)", fontSize: 9.5, color: "var(--ink-soft)", fontWeight: 600 }}>
                      <i style={{ width: 6, height: 6, borderRadius: 2, background: r.status === "online" ? "var(--status-online)" : "var(--neutral-mark)" }} />
                      {r.last_seen_at ? relativeTime(r.last_seen_at) : "-"}
                    </div>
                  </div>
                </div>
              );
            })}
            {!items.length && <div className="m-4 rounded-[14px] border border-dashed border-line bg-paper py-14 text-center text-xs text-ink-muted">{t("暂无 Runtime")}</div>}
          </div>
        </div>
      </section>

      <NoteStrip lead={t("说明")} items={[t("Runtime 在线状态每 30–60 秒聚合。")]} />
      <PageFoot left="ATLAS / INFRASTRUCTURE · RUNTIMES" />
    </div>
  );
}
