import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Bot, Clock3 } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { formatNumber, relativeTime } from "@/lib/format";
import { useI18n } from "@/i18n";

type Translate = (text: string, vars?: Record<string, string | number>) => string;

function formatElapsed(seconds: number | null | undefined) {
  if (seconds === null || seconds === undefined || seconds < 0) return "-";
  const total = Math.floor(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hours > 0 ? `${pad(hours)}:${pad(minutes)}:${pad(secs)}` : `${pad(minutes)}:${pad(secs)}`;
}

function runtimeStatusLabel(status: string | null | undefined, t: Translate) {
  if (status === "online") return t("在线");
  if (status === "offline") return t("离线");
  return status || t("未知");
}

export interface WorkingAgent {
  id: string;
  name: string;
  workspace_id: string;
  workspace_name: string;
  owner_name?: string | null;
  initiator_name?: string | null;
  runtime_name?: string | null;
  runtime_status?: string | null;
  model?: string | null;
  task_id?: string | null;
  task_status?: string | null;
  trigger_summary?: string | null;
  issue_id?: string | null;
  issue_number?: number | null;
  issue_title?: string | null;
  chat_title?: string | null;
  started_at?: string | null;
  running_seconds?: number | null;
  updated_at?: string | null;
}

export function WorkingAgentsPanel({
  agents,
  total,
  canViewAgent,
}: {
  agents: WorkingAgent[];
  total: number;
  canViewAgent: boolean;
}) {
  const { t } = useI18n();
  const title = t("正在工作的 Agent");
  const [now, setNow] = useState(() => Date.now());
  const [anchor, setAnchor] = useState(() => ({ agents, at: Date.now() }));
  const hasWorking = total > 0 && agents.length > 0;
  const onlineCount = agents.filter((a) => a.runtime_status === "online").length;

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Reset the live timer baseline whenever a fresh snapshot arrives from the API.
  useEffect(() => {
    setAnchor({ agents, at: Date.now() });
    setNow(Date.now());
  }, [agents]);

  const elapsedFor = (a: WorkingAgent) => {
    if (!a.task_id) return null;
    const base = a.running_seconds ?? 0;
    if (anchor.agents === agents) {
      return base + Math.max(0, Math.floor((now - anchor.at) / 1000));
    }
    return base;
  };

  return (
    <section className="panel panel-pad working-panel">
      <div className="working-head">
        <div>
          <div className="working-title-row">
            <span className="working-title-icon" aria-hidden="true">
              <Bot />
            </span>
            <h2 className="panel-title working-title" aria-label={title}>
              {Array.from(title).map((ch, i) => (
                <span
                  key={`${ch}-${i}`}
                  className="working-title-char"
                  style={{ "--char-index": i } as CSSProperties}
                  aria-hidden="true"
                >
                  {ch === " " ? "\u00A0" : ch}
                </span>
              ))}
            </h2>
            <span className={`working-count ${hasWorking ? "live" : ""}`}>
              <span className="working-count-text">{formatNumber(total)} Running</span>
            </span>
          </div>
          <div className="panel-sub">{t("实时展示正在执行任务的 Agent、当前任务与运行节点")}</div>
        </div>
        <div className="working-head-actions">
          {hasWorking && (
            <span className="working-meta-chip">
              <i aria-hidden="true" />
              {t("在线 Runtime")} <b>{onlineCount}/{agents.length}</b>
            </span>
          )}
          {canViewAgent && (
            <Button asChild variant="ghost" size="sm">
              <Link to="/agents">
                {t("查看全部")} <ArrowRight className="h-3 w-3" />
              </Link>
            </Button>
          )}
        </div>
      </div>

      {hasWorking ? (
        <div className="working-list">
          <div className="working-row working-row-head">
            <span>{t("Agent · 工作区")}</span>
            <span>{t("Runtime · 模型")}</span>
            <span>{t("当前任务")}</span>
            <span>{t("已运行")}</span>
            <span />
          </div>
          {agents.map((a) => {
            const task = a.issue_id && a.issue_title
              ? { kind: "issue", label: a.issue_number ? `Issue #${a.issue_number}` : "Issue", title: a.issue_title }
              : a.trigger_summary
                ? { kind: "task", label: t("任务"), title: a.trigger_summary }
                : a.chat_title
                  ? { kind: "chat", label: t("对话"), title: a.chat_title }
                  : a.task_id
                    ? { kind: "task", label: t("任务"), title: t("任务 {id}", { id: a.task_id.slice(0, 8) }) }
                    : null;
            const content = (
              <>
                <div className="working-agent">
                  <Avatar name={a.name} size="md" status="working" />
                  <div className="working-agent-copy">
                    <div className="working-agent-name" title={a.name}>{a.name}</div>
                    <div className="working-agent-meta">
                      <span className="pill-tag">{a.workspace_name}</span>
                      {a.owner_name && <span className="truncate" title={`Owner ${a.owner_name}`}>{t("Owner")} · {a.owner_name}</span>}
                    </div>
                  </div>
                </div>
                <div className="working-runtime">
                  <div className="working-runtime-name">
                    <span title={a.runtime_name || undefined}>{a.runtime_name || t("未绑定 Runtime")}</span>
                    <span className={`working-runtime-state ${a.runtime_status === "online" ? "online" : ""}`}>
                      <i /> {runtimeStatusLabel(a.runtime_status, t)}
                    </span>
                  </div>
                  {a.model ? (
                    <span className="tag mono working-model" title={a.model}>{a.model}</span>
                  ) : (
                    <span className="working-model-empty">{t("未指定模型")}</span>
                  )}
                </div>
                <div className="working-task">
                  {task ? (
                    <>
                      <div className="working-task-head">
                        <span className={`working-task-chip ${task.kind}`}>{task.label}</span>
                        <span className="working-task-main" title={task.title}>{task.title}</span>
                      </div>
                      <div className="working-task-sub">
                        <span className="working-task-dot" />
                        {t("运行中")}
                        {a.initiator_name && (
                          <>
                            {" · "}
                            <span className="working-task-initiator" title={t("任务发起人")}>
                              {t("发起人 {name}", { name: a.initiator_name })}
                            </span>
                          </>
                        )}
                        {a.started_at ? ` · ${t("开始于 {time}", { time: relativeTime(a.started_at) })}` : ""}
                      </div>
                    </>
                  ) : (
                    <span className="working-task-empty">{t("暂无进行中的任务")}</span>
                  )}
                </div>
                <div className="working-elapsed">
                  <div className="working-elapsed-val">
                    <Clock3 aria-hidden="true" />
                    {a.task_id ? formatElapsed(elapsedFor(a)) : "-"}
                  </div>
                  <div className="working-elapsed-sub">{a.task_id ? t("实时计时") : t("等待新任务")}</div>
                </div>
                <div className="working-arrow">
                  {canViewAgent && (
                    <span className="dir-arrow">
                      <ArrowRight />
                    </span>
                  )}
                </div>
              </>
            );
            return canViewAgent ? (
              <Link key={a.id} to={`/agents/${a.id}`} className="working-row">
                {content}
              </Link>
            ) : (
              <div key={a.id} className="working-row">
                {content}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="working-empty">
          <div className="working-empty-icon">
            <Bot />
          </div>
          <div className="working-empty-title">{t("当前没有正在工作的 Agent")}</div>
          <div className="working-empty-sub">{t("当 Agent 开始执行任务后，会实时出现在这里")}</div>
        </div>
      )}
      {total > agents.length && hasWorking && (
        <div className="working-more">{t("仅展示前 {shown} 个，共 {total} 个正在工作的 Agent", { shown: agents.length, total: formatNumber(total) })}</div>
      )}
    </section>
  );
}
