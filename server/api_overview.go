package main

import (
	"context"
	"github.com/jackc/pgx/v5"
	"net/http"
	"strconv"
	"strings"
	"time"
)

func (s *Server) handleOverview(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	days := parseDaysDefault(r, 7)
	workspaceID := strings.TrimSpace(r.URL.Query().Get("workspace_id"))
	// Scope every overview query through filtered CTEs; system views remain global.
	if workspaceID != "" {
		var exists bool
		if err := s.roDB.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM console_ro.workspaces WHERE id::text=$1)`, workspaceID).Scan(&exists); err != nil {
			writeError(w, http.StatusInternalServerError, "加载工作区失败")
			return
		}
		if !exists {
			writeError(w, http.StatusBadRequest, "工作区不存在")
			return
		}
	}
	// The workspace value is bound as the last parameter, never interpolated.
	scopeQuery := func(sql string, args []any) (string, []any) {
		if workspaceID == "" {
			return sql, args
		}
		param := "$" + strconv.Itoa(len(args)+1)
		ctes := []string{}
		for _, view := range []string{"agents", "skills", "issues", "projects", "runtimes", "docs", "comments", "chat_sessions", "attachments", "tasks", "usage_events", "members"} {
			ctes = append(ctes, view+" AS (SELECT * FROM console_ro."+view+" WHERE workspace_id::text="+param+")")
			sql = strings.ReplaceAll(sql, "console_ro."+view, view)
		}
		ctes = append(ctes, "workspaces AS (SELECT * FROM console_ro.workspaces WHERE id::text="+param+")",
			"users AS (SELECT * FROM console_ro.users WHERE id IN (SELECT user_id FROM members))",
			"client_usage_daily AS (SELECT * FROM console_ro.client_usage_daily WHERE user_id IN (SELECT user_id FROM members))")
		for _, view := range []string{"workspaces", "users", "client_usage_daily"} {
			sql = strings.ReplaceAll(sql, "console_ro."+view, view)
		}
		return "WITH " + strings.Join(ctes, ",") + " " + sql, append(args, workspaceID)
	}
	queryRow := func(ctx context.Context, sql string, args ...any) pgx.Row {
		sql, args = scopeQuery(sql, args)
		return s.roDB.QueryRow(ctx, sql, args...)
	}
	query := func(ctx context.Context, sql string, args ...any) (pgx.Rows, error) {
		sql, args = scopeQuery(sql, args)
		return s.roDB.Query(ctx, sql, args...)
	}

	var counts struct {
		Users           int   `json:"users"`
		Workspaces      int   `json:"workspaces"`
		Agents          int   `json:"agents"`
		ArchivedAgents  int   `json:"archived_agents"`
		Skills          int   `json:"skills"`
		Issues          int   `json:"issues"`
		Projects        int   `json:"projects"`
		RuntimesOnline  int   `json:"runtimes_online"`
		RuntimesTotal   int   `json:"runtimes_total"`
		IssuesDone      int   `json:"issues_done"`
		IssuesOpen      int   `json:"issues_open"`
		Docs            int   `json:"docs"`
		Comments        int   `json:"comments"`
		ChatSessions    int   `json:"chat_sessions"`
		Attachments     int   `json:"attachments"`
		AttachmentBytes int64 `json:"attachment_bytes"`
	}
	err := queryRow(ctx, `
SELECT
  (SELECT count(*) FROM console_ro.users WHERE deleted_at IS NULL)::int,
  (SELECT count(*) FROM console_ro.workspaces)::int,
  (SELECT count(*) FROM console_ro.agents WHERE archived_at IS NULL)::int,
  (SELECT count(*) FROM console_ro.agents WHERE archived_at IS NOT NULL)::int,
  (SELECT count(*) FROM console_ro.skills)::int,
  (SELECT count(*) FROM console_ro.issues)::int,
  (SELECT count(*) FROM console_ro.projects WHERE archived_at IS NULL)::int,
  (SELECT count(*) FROM console_ro.runtimes WHERE status = 'online')::int,
  (SELECT count(*) FROM console_ro.runtimes)::int,
  (SELECT count(*) FROM console_ro.issues WHERE status_category = 'done')::int,
  (SELECT count(*) FROM console_ro.issues WHERE status_category IN ('unstarted', 'started'))::int,
  (SELECT count(*) FROM console_ro.docs)::int,
  (SELECT count(*) FROM console_ro.comments WHERE deleted_at IS NULL)::int,
  (SELECT count(*) FROM console_ro.chat_sessions)::int,
  (SELECT count(*) FROM console_ro.attachments)::int,
  (SELECT COALESCE(sum(size_bytes),0)::bigint FROM console_ro.attachments)`).Scan(
		&counts.Users, &counts.Workspaces, &counts.Agents, &counts.ArchivedAgents,
		&counts.Skills, &counts.Issues, &counts.Projects, &counts.RuntimesOnline, &counts.RuntimesTotal,
		&counts.IssuesDone, &counts.IssuesOpen, &counts.Docs, &counts.Comments, &counts.ChatSessions,
		&counts.Attachments, &counts.AttachmentBytes)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载统计失败")
		return
	}

	tasksStats := func(d int) map[string]any {
		var total, completed, failed, cancelled, active int
		_ = queryRow(ctx, `
SELECT count(*)::int,
 count(*) FILTER (WHERE status = 'completed')::int,
 count(*) FILTER (WHERE status = 'failed')::int,
 count(*) FILTER (WHERE status = 'cancelled')::int,
 count(*) FILTER (WHERE status IN ('queued','dispatched','running','waiting_local_directory','deferred'))::int
FROM console_ro.tasks WHERE created_at >= now() - make_interval(days => $1)`, d).Scan(&total, &completed, &failed, &cancelled, &active)
		rate := 0.0
		denom := completed + failed + cancelled
		if denom > 0 {
			rate = float64(completed) / float64(denom)
		}
		return map[string]any{
			"days": d, "total": total, "completed": completed, "failed": failed,
			"cancelled": cancelled, "active": active, "success_rate": rate,
		}
	}

	var active7, active30 int
	_ = queryRow(ctx, `
SELECT
 (SELECT count(DISTINCT user_id) FROM console_ro.client_usage_daily WHERE activity_date >= current_date - 6)::int,
 (SELECT count(DISTINCT user_id) FROM console_ro.client_usage_daily WHERE activity_date >= current_date - 29)::int`).Scan(&active7, &active30)

	f := usageFilter{Days: days, WorkspaceID: workspaceID}
	models, err := usageByModel(ctx, s.roDB, f)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载用量失败")
		return
	}
	usageTotals := totalsFromModels(models)
	byWorkspace, _ := usageByWorkspace(ctx, s.roDB, f)
	daily, err := usageDaily(ctx, s.roDB, f)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载趋势失败")
		return
	}

	// Daily task stats and active users for the trend chart.
	taskByDay := map[string][4]int{}
	if rows, err := query(ctx, `
SELECT (created_at AT TIME ZONE 'UTC')::date::text,
 count(*)::int,
 count(*) FILTER (WHERE status = 'completed')::int,
 count(*) FILTER (WHERE status = 'failed')::int,
 count(*) FILTER (WHERE status = 'cancelled')::int
FROM console_ro.tasks WHERE created_at >= now() - make_interval(days => $1)
GROUP BY 1`, days); err == nil {
		for rows.Next() {
			var d string
			var total, completed, failed, cancelled int
			if err := rows.Scan(&d, &total, &completed, &failed, &cancelled); err == nil {
				taskByDay[d] = [4]int{total, completed, failed, cancelled}
			}
		}
		rows.Close()
	}
	activeByDay := map[string]int{}
	if rows, err := query(ctx, `
SELECT activity_date::text, count(DISTINCT user_id)::int
FROM console_ro.client_usage_daily WHERE activity_date >= current_date - ($1::int - 1)
GROUP BY 1`, days); err == nil {
		for rows.Next() {
			var d string
			var n int
			if err := rows.Scan(&d, &n); err == nil {
				activeByDay[d] = n
			}
		}
		rows.Close()
	}

	trend := make([]map[string]any, 0, len(daily))
	for _, p := range daily {
		t := taskByDay[p.Date]
		trend = append(trend, map[string]any{
			"date":            p.Date,
			"input_tokens":    p.InputTokens,
			"output_tokens":   p.OutputTokens,
			"total_tokens":    p.TotalTokens,
			"cost_usd":        p.CostUSD,
			"tasks_total":     t[0],
			"tasks_completed": t[1],
			"tasks_failed":    t[2],
			"tasks_cancelled": t[3],
			"active_users":    activeByDay[p.Date],
		})
	}

	topAgents := make([]map[string]any, 0)
	if rows, err := query(ctx, `
SELECT a.id::text, a.name, a.workspace_name,
 COALESCE(t.total,0)::int, COALESCE(t.completed,0)::int, COALESCE(t.failed,0)::int, COALESCE(t.cancelled,0)::int,
 COALESCE(u.tokens,0)::bigint
FROM console_ro.agents a
LEFT JOIN (
 SELECT agent_id, count(*)::int total,
  count(*) FILTER (WHERE status='completed')::int completed,
  count(*) FILTER (WHERE status='failed')::int failed,
  count(*) FILTER (WHERE status='cancelled')::int cancelled
 FROM console_ro.tasks WHERE created_at >= now() - make_interval(days => $1)
 GROUP BY agent_id
) t ON t.agent_id = a.id
LEFT JOIN (
 SELECT agent_id, sum(input_tokens + output_tokens + cache_read_tokens + cache_write_tokens)::bigint tokens
 FROM console_ro.usage_events WHERE created_at >= now() - make_interval(days => $1)
 GROUP BY agent_id
) u ON u.agent_id = a.id
WHERE a.archived_at IS NULL
ORDER BY COALESCE(u.tokens,0) DESC, COALESCE(t.total,0) DESC
LIMIT 8`, days); err == nil {
		for rows.Next() {
			var id, name, ws string
			var total, completed, failed, cancelled int
			var tokens int64
			if err := rows.Scan(&id, &name, &ws, &total, &completed, &failed, &cancelled, &tokens); err == nil {
				rate := 0.0
				denom := completed + failed + cancelled
				if denom > 0 {
					rate = float64(completed) / float64(denom)
				}
				topAgents = append(topAgents, map[string]any{
					"id": id, "name": name, "workspace_name": ws,
					"tasks": total, "completed": completed, "failed": failed, "cancelled": cancelled,
					"success_rate": rate, "tokens": tokens,
				})
			}
		}
		rows.Close()
	}

	// Agents currently working (live state; scoped by workspace filter, not by time range).
	workingAgents := make([]map[string]any, 0)
	workingAgentsTotal := 0
	if err := queryRow(ctx, `
SELECT count(*)::int FROM console_ro.agents
WHERE archived_at IS NULL AND status = 'working'`).Scan(&workingAgentsTotal); err != nil {
		workingAgentsTotal = 0
	}
	chatTitleExpr := "''::text"
	chatTitleJoin := ""
	if _, err := s.roDB.Exec(ctx, `SELECT title FROM console_ro.chat_sessions LIMIT 0`); err == nil {
		chatTitleExpr = "COALESCE(cs.title, '')"
		chatTitleJoin = "\nLEFT JOIN console_ro.chat_sessions cs ON cs.id = t.chat_session_id"
	}
	workingSQL := `
SELECT a.id::text, a.name, COALESCE(a.avatar_url, ''), a.workspace_id::text, a.workspace_name,
 COALESCE(a.owner_name, ''), COALESCE(a.runtime_id::text, ''), COALESCE(a.runtime_name, ''),
 COALESCE(a.runtime_status, ''), COALESCE(a.model, ''), a.updated_at,
 t.id::text, COALESCE(t.status, ''), t.trigger_summary,
 i.id::text, i.number, i.title,
 ` + chatTitleExpr + `,
 t.started_at,
 COALESCE(EXTRACT(EPOCH FROM (now() - COALESCE(t.started_at, t.created_at)))::bigint, 0),
 COALESCE(iu.name, '')
FROM console_ro.agents a
LEFT JOIN LATERAL (
 SELECT tk.id, tk.status, tk.trigger_summary, tk.issue_id, tk.chat_session_id, tk.started_at, tk.created_at,
  tk.initiator_user_id, tk.originator_user_id
 FROM console_ro.tasks tk
 WHERE tk.agent_id = a.id AND tk.status = 'running'
 ORDER BY tk.started_at DESC NULLS LAST, tk.created_at DESC
 LIMIT 1
) t ON true
LEFT JOIN console_ro.issues i ON i.id = t.issue_id` + chatTitleJoin + `
LEFT JOIN console_ro.users iu ON iu.id = COALESCE(t.initiator_user_id, t.originator_user_id)
WHERE a.archived_at IS NULL AND a.status = 'working'
ORDER BY t.started_at ASC NULLS LAST, a.name ASC
LIMIT 50`
	if rows, err := query(ctx, workingSQL); err == nil {
		for rows.Next() {
			var id, name, avatar, wsID, wsName, ownerName, runtimeID, runtimeName, runtimeStatus, model string
			var updatedAt time.Time
			var taskID, triggerSummary, issueID, issueTitle *string
			var chatTitle, taskStatus string
			var issueNumber *int
			var startedAt *time.Time
			var runningSeconds int64
			var initiatorName string
			if err := rows.Scan(&id, &name, &avatar, &wsID, &wsName, &ownerName,
				&runtimeID, &runtimeName, &runtimeStatus, &model, &updatedAt,
				&taskID, &taskStatus, &triggerSummary, &issueID, &issueNumber, &issueTitle,
				&chatTitle, &startedAt, &runningSeconds, &initiatorName); err != nil {
				continue
			}
			workingAgents = append(workingAgents, map[string]any{
				"id": id, "name": name, "avatar_url": avatar,
				"workspace_id": wsID, "workspace_name": wsName, "owner_name": ownerName,
				"runtime_id": runtimeID, "runtime_name": runtimeName, "runtime_status": runtimeStatus,
				"model": model, "updated_at": updatedAt,
				"task_id": taskID, "task_status": taskStatus, "trigger_summary": triggerSummary,
				"issue_id": issueID, "issue_number": issueNumber, "issue_title": issueTitle,
				"chat_title": chatTitle,
				"initiator_name": initiatorName,
				"started_at": startedAt, "running_seconds": runningSeconds,
			})
		}
		rows.Close()
	}

	failures := make([]map[string]any, 0)
	if rows, err := query(ctx, `
SELECT COALESCE(NULLIF(failure_reason, ''), '未知原因') AS reason, count(*)::int
FROM console_ro.tasks
WHERE status = 'failed' AND created_at >= now() - make_interval(days => $1)
GROUP BY 1 ORDER BY 2 DESC LIMIT 8`, days); err == nil {
		for rows.Next() {
			var reason string
			var count int
			if err := rows.Scan(&reason, &count); err == nil {
				failures = append(failures, map[string]any{"reason": reason, "count": count})
			}
		}
		rows.Close()
	}

	runtimeStatus := make([]map[string]any, 0)
	if rows, err := query(ctx, `SELECT status, count(*)::int FROM console_ro.runtimes GROUP BY 1 ORDER BY 2 DESC`); err == nil {
		for rows.Next() {
			var status string
			var count int
			if err := rows.Scan(&status, &count); err == nil {
				runtimeStatus = append(runtimeStatus, map[string]any{"status": status, "count": count})
			}
		}
		rows.Close()
	}

	var rollup map[string]any = map[string]any{}
	var watermark, lastFinished *time.Time
	var lastRows int
	var lastError *string
	if err := s.roDB.QueryRow(ctx, `
SELECT watermark_at, last_run_finished_at, last_run_rows, last_error
FROM console_ro.rollup_state ORDER BY id LIMIT 1`).Scan(&watermark, &lastFinished, &lastRows, &lastError); err == nil {
		rollup = map[string]any{
			"watermark_at":         watermark,
			"last_run_finished_at": lastFinished,
			"last_run_rows":        lastRows,
			"last_error":           lastError,
		}
	}

	var dbSize int64
	_ = s.roDB.QueryRow(ctx, `SELECT pg_database_size(current_database())::bigint`).Scan(&dbSize)

	issueByCategory := make([]map[string]any, 0)
	if rows, err := query(ctx, `
SELECT status_category, count(*)::int FROM console_ro.issues GROUP BY 1 ORDER BY 2 DESC`); err == nil {
		for rows.Next() {
			var category string
			var n int
			if rows.Scan(&category, &n) == nil {
				issueByCategory = append(issueByCategory, map[string]any{"category": category, "count": n})
			}
		}
		rows.Close()
	}
	doneRate := 0.0
	if counts.Issues > 0 {
		doneRate = float64(counts.IssuesDone) / float64(counts.Issues)
	}
	var memberComments, agentComments int
	_ = queryRow(ctx, `
SELECT count(*) FILTER (WHERE author_type = 'member')::int,
 count(*) FILTER (WHERE author_type = 'agent')::int
FROM console_ro.comments WHERE deleted_at IS NULL`).Scan(&memberComments, &agentComments)

	writeJSON(w, http.StatusOK, map[string]any{
		"issue_summary": map[string]any{
			"total": counts.Issues, "done": counts.IssuesDone, "open": counts.IssuesOpen,
			"done_rate": doneRate, "by_category": issueByCategory,
		},
		"collab": map[string]any{
			"docs": counts.Docs, "comments": counts.Comments,
			"member_comments": memberComments, "agent_comments": agentComments,
			"chat_sessions": counts.ChatSessions, "attachments": counts.Attachments,
			"attachment_bytes": counts.AttachmentBytes,
		},
		"generated_at":         time.Now().UTC(),
		"days":                 days,
		"counts":               counts,
		"tasks":                tasksStats(days),
		"tasks_7d":             tasksStats(7),
		"active_users":         map[string]any{"7d": active7, "30d": active30},
		"usage_totals":         usageTotals,
		"trend":                trend,
		"workspace_share":      byWorkspace,
		"model_share":          models,
		"top_agents":           topAgents,
		"working_agents":       workingAgents,
		"working_agents_total": workingAgentsTotal,
		"failures":             failures,
		"runtime_status":       runtimeStatus,
		"rollup":               rollup,
		"system": map[string]any{
			"version":       s.version,
			"db_size_bytes": dbSize,
			"server_time":   time.Now().UTC(),
		},
	})
}
