import { Link } from "react-router-dom";
import { ArrowRight, Bot, Clock3 } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Button } from "@/components/ui/button";
import { formatNumber, relativeTime } from "@/lib/format";

function formatElapsed(seconds?: number | null) {
  if (seconds === null || seconds === undefined || seconds < 0) return "-";
  if (seconds < 60) return `${Math.round(seconds)} 秒`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分 ${Math.floor(seconds % 60)} 秒`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时 ${minutes % 60} 分`;
  return `${Math.floor(hours / 24)} 天 ${hours % 24} 小时`;
}

function runtimeStatusLabel(status?: string | null) {
  if (status === "online") return "在线";
  if (status === "offline") return "离线";
  return status || "未知";
}

export interface WorkingAgent {
  id: string;
  name: string;
  workspace_id: string;
  workspace_name: string;
  owner_name?: string | null;
  runtime_name?: string | null;
  runtime_status?: string | null;
  model?: string | null;
  task_id?: string | null;
  task_status?: string | null;
  trigger_summary?: string | null;
  issue_id?: string | null;
  issue_number?: number | null;
  issue_title?: string | null;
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
  const hasWorking = total > 0 && agents.length > 0;
  return (
    <section className="panel panel-pad working-panel">
      <div className="working-head">
        <div>
          <div className="working-title-row">
            <span className={`working-pulse ${hasWorking ? "live" : ""}`} aria-hidden="true" />
            <h2 className="panel-title">正在工作的 Agent</h2>
            <span className={`working-count ${hasWorking ? "live" : ""}`}>{formatNumber(total)} WORKING</span>
          </div>
          <div className="panel-sub">实时展示正在执行任务的 Agent、当前任务与运行节点</div>
        </div>
        {canViewAgent && (
          <Button asChild variant="ghost" size="sm">
            <Link to="/agents">
              查看全部 <ArrowRight className="h-3 w-3" />
            </Link>
          </Button>
        )}
      </div>

      {hasWorking ? (
        <div className="working-list">
          <div className="working-row working-row-head">
            <span>Agent · 工作区</span>
            <span>Runtime · 模型</span>
            <span>当前任务</span>
            <span>已运行</span>
            <span />
          </div>
          {agents.map((a) => {
            const taskText = a.issue_id && a.issue_title
              ? a.issue_title
              : a.trigger_summary || (a.task_id ? `任务 ${a.task_id.slice(0, 8)}` : "");
            const content = (
              <>
                <div className="working-agent">
                  <Avatar name={a.name} size="md" status="working" />
                  <div className="working-agent-copy">
                    <div className="working-agent-name" title={a.name}>{a.name}</div>
                    <div className="working-agent-meta">
                      <span className="pill-tag">{a.workspace_name}</span>
                      {a.owner_name && <span className="truncate" title={`Owner ${a.owner_name}`}>Owner {a.owner_name}</span>}
                    </div>
                  </div>
                </div>
                <div className="working-runtime">
                  <div className="working-runtime-name">
                    <span title={a.runtime_name || undefined}>{a.runtime_name || "未绑定 Runtime"}</span>
                    <span className={`working-runtime-state ${a.runtime_status === "online" ? "online" : ""}`}>
                      <i /> {runtimeStatusLabel(a.runtime_status)}
                    </span>
                  </div>
                  {a.model ? (
                    <span className="tag mono working-model" title={a.model}>{a.model}</span>
                  ) : (
                    <span className="working-model-empty">未指定模型</span>
                  )}
                </div>
                <div className="working-task">
                  {a.task_id ? (
                    <>
                      <div className="working-task-main" title={taskText}>
                        {a.issue_id && a.issue_title ? (
                          <>
                            {a.issue_number ? <span className="working-issue-no">#{a.issue_number}</span> : null}
                            {a.issue_title}
                          </>
                        ) : (
                          taskText
                        )}
                      </div>
                      <div className="working-task-sub">
                        <span className="working-task-dot" />
                        任务运行中{a.started_at ? ` · 开始于 ${relativeTime(a.started_at)}` : ""}
                      </div>
                    </>
                  ) : (
                    <span className="working-task-empty">暂无进行中的任务</span>
                  )}
                </div>
                <div className="working-elapsed">
                  <div className="working-elapsed-val">
                    <Clock3 aria-hidden="true" />
                    {a.task_id ? formatElapsed(a.running_seconds) : "-"}
                  </div>
                  <div className="working-elapsed-sub">{a.task_id ? "持续运行中" : "等待新任务"}</div>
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
          <div className="working-empty-title">当前没有正在工作的 Agent</div>
          <div className="working-empty-sub">当 Agent 开始执行任务后，会实时出现在这里</div>
        </div>
      )}
      {total > agents.length && hasWorking && (
        <div className="working-more">仅展示前 {agents.length} 个，共 {formatNumber(total)} 个正在工作的 Agent</div>
      )}
    </section>
  );
}
