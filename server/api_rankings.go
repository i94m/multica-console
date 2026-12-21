package main

import (
	"context"
	"fmt"
	"net/http"
	"sort"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

type userMetric struct {
	Tokens         int64
	CostUSD        float64
	UnpricedTokens int64
	Tasks          int
	Completed      int
	Failed         int
	Cancelled      int
	ActiveDays     int
	IssuesCreated  int
	Comments       int
	Docs           int
	ChatSessions   int
	Actions        int
	LastTaskAt     *time.Time
}

func ensureUser(m map[string]*userMetric, id string) *userMetric {
	if v, ok := m[id]; ok {
		return v
	}
	v := &userMetric{}
	m[id] = v
	return v
}

// loadUserMetrics aggregates per-user work, token, and collaboration metrics
// for the last `days` days. workspaceID optionally narrows all contribution
// metrics to a single workspace (active days stay global client activity).
func loadUserMetrics(ctx context.Context, db *pgxpool.Pool, days int, workspaceID string) (map[string]*userMetric, error) {
	out := map[string]*userMetric{}

	// 1) Token usage attributed to the task initiator (fallback originator).
	{
		args := []any{days}
		wsCond := ""
		if workspaceID != "" {
			args = append(args, workspaceID)
			wsCond = fmt.Sprintf(" AND tu.workspace_id = $%d::uuid", len(args))
		}
		rows, err := scanDimModelRows(ctx, db, `
SELECT tu.user_id::text, '', '', tu.provider, tu.model,
 COALESCE(sum(tu.input_tokens),0)::bigint, COALESCE(sum(tu.output_tokens),0)::bigint,
 COALESCE(sum(tu.cache_read_tokens),0)::bigint, COALESCE(sum(tu.cache_write_tokens),0)::bigint,
 0::bigint, COALESCE(sum(tu.cost_usd_ticks),0)::bigint
FROM console_ro.task_usage tu
WHERE tu.created_at >= now() - make_interval(days => $1) AND tu.user_id IS NOT NULL`+wsCond+`
GROUP BY 1, tu.provider, tu.model`, args)
		if err != nil {
			return nil, err
		}
		for _, u := range aggregateDim(rows, func(r dimModelRow) (string, string, string, string) {
			return r.ID, r.ID, "", ""
		}) {
			m := ensureUser(out, u.ID)
			m.Tokens += u.TotalTokens
			m.CostUSD += u.CostUSD
			m.UnpricedTokens += u.UnpricedTokens
		}
	}

	// 2) Tasks initiated by each user.
	{
		args := []any{days}
		wsCond := ""
		if workspaceID != "" {
			args = append(args, workspaceID)
			wsCond = fmt.Sprintf(" AND workspace_id = $%d::uuid", len(args))
		}
		rows, err := db.Query(ctx, `
SELECT COALESCE(initiator_user_id, originator_user_id)::text,
 count(*)::int,
 count(*) FILTER (WHERE status = 'completed')::int,
 count(*) FILTER (WHERE status = 'failed')::int,
 count(*) FILTER (WHERE status = 'cancelled')::int,
 max(created_at)
FROM console_ro.tasks
WHERE created_at >= now() - make_interval(days => $1)
  AND COALESCE(initiator_user_id, originator_user_id) IS NOT NULL`+wsCond+`
GROUP BY 1`, args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var uid string
			var total, completed, failed, cancelled int
			var last *time.Time
			if err := rows.Scan(&uid, &total, &completed, &failed, &cancelled, &last); err != nil {
				rows.Close()
				return nil, err
			}
			m := ensureUser(out, uid)
			m.Tasks, m.Completed, m.Failed, m.Cancelled, m.LastTaskAt = total, completed, failed, cancelled, last
		}
		rows.Close()
	}

	// 3) Client active days (global; client_usage_daily workspace_id is usually NULL).
	rows, err := db.Query(ctx, `
SELECT user_id::text, count(DISTINCT activity_date)::int
FROM console_ro.client_usage_daily
WHERE activity_date >= current_date - ($1::int - 1)
GROUP BY 1`, days)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var uid string
		var n int
		if err := rows.Scan(&uid, &n); err != nil {
			rows.Close()
			return nil, err
		}
		ensureUser(out, uid).ActiveDays = n
	}
	rows.Close()

	// 4) Collaboration contributions, all grouped by member id in one query each.
	type contribQuery struct {
		sql  string
		dest func(m *userMetric, n int)
	}
	wsCond := ""
	args := []any{days}
	if workspaceID != "" {
		args = append(args, workspaceID)
		wsCond = fmt.Sprintf(" AND workspace_id = $%d::uuid", len(args))
	}
	queries := []struct {
		sql  string
		dest func(m *userMetric, n int)
	}{
		{
			sql: `SELECT author_id::text, count(*)::int FROM console_ro.comments
WHERE deleted_at IS NULL AND author_type = 'member' AND author_id IS NOT NULL
  AND created_at >= now() - make_interval(days => $1)` + wsCond + ` GROUP BY 1`,
			dest: func(m *userMetric, n int) { m.Comments = n },
		},
		{
			sql: `SELECT creator_id::text, count(*)::int FROM console_ro.issues
WHERE creator_type = 'member' AND creator_id IS NOT NULL
  AND created_at >= now() - make_interval(days => $1)` + wsCond + ` GROUP BY 1`,
			dest: func(m *userMetric, n int) { m.IssuesCreated = n },
		},
		{
			sql: `SELECT created_by_id::text, count(*)::int FROM console_ro.docs
WHERE created_by_type = 'member' AND created_by_id IS NOT NULL
  AND created_at >= now() - make_interval(days => $1)` + wsCond + ` GROUP BY 1`,
			dest: func(m *userMetric, n int) { m.Docs = n },
		},
		{
			sql: `SELECT creator_id::text, count(*)::int FROM console_ro.chat_sessions
WHERE creator_id IS NOT NULL
  AND created_at >= now() - make_interval(days => $1)` + wsCond + ` GROUP BY 1`,
			dest: func(m *userMetric, n int) { m.ChatSessions = n },
		},
		{
			sql: `SELECT actor_id::text, count(*)::int FROM console_ro.activity_log
WHERE actor_type = 'member' AND actor_id IS NOT NULL
  AND created_at >= now() - make_interval(days => $1)` + wsCond + ` GROUP BY 1`,
			dest: func(m *userMetric, n int) { m.Actions = n },
		},
	}
	_ = contribQuery{}
	for _, cq := range queries {
		rows, err := db.Query(ctx, cq.sql, args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var uid string
			var n int
			if err := rows.Scan(&uid, &n); err != nil {
				rows.Close()
				return nil, err
			}
			cq.dest(ensureUser(out, uid), n)
		}
		rows.Close()
	}
	return out, nil
}

type agentMetric struct {
	Tokens         int64
	CostUSD        float64
	UnpricedTokens int64
	Tasks          int
	Completed      int
	Failed         int
	Cancelled      int
	AvgDuration    *float64
	LastTaskAt     *time.Time
	Comments       int
	Actions        int
}

// loadAgentMetrics aggregates per-agent task, usage and collaboration metrics.
// Usage comes from task-level usage events; tasks from agent_task_queue.
func loadAgentMetrics(ctx context.Context, db *pgxpool.Pool, days int, workspaceID string) (map[string]*agentMetric, error) {
	out := map[string]*agentMetric{}
	ensure := func(id string) *agentMetric {
		if v, ok := out[id]; ok {
			return v
		}
		v := &agentMetric{}
		out[id] = v
		return v
	}

	usage, err := usageByAgent(ctx, db, usageFilter{Days: days, WorkspaceID: workspaceID})
	if err != nil {
		return nil, err
	}
	for _, u := range usage {
		m := ensure(u.ID)
		m.Tokens = u.TotalTokens
		m.CostUSD = u.CostUSD
		m.UnpricedTokens = u.UnpricedTokens
	}

	args := []any{days}
	wsCond := ""
	if workspaceID != "" {
		args = append(args, workspaceID)
		wsCond = fmt.Sprintf(" AND workspace_id = $%d::uuid", len(args))
	}
	rows, err := db.Query(ctx, `
SELECT agent_id::text, count(*)::int,
 count(*) FILTER (WHERE status = 'completed')::int,
 count(*) FILTER (WHERE status = 'failed')::int,
 count(*) FILTER (WHERE status = 'cancelled')::int,
 avg(duration_seconds) FILTER (WHERE duration_seconds > 0)::float8,
 max(created_at)
FROM console_ro.tasks
WHERE created_at >= now() - make_interval(days => $1)`+wsCond+`
GROUP BY 1`, args...)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var id string
		var total, completed, failed, cancelled int
		var avg *float64
		var last *time.Time
		if err := rows.Scan(&id, &total, &completed, &failed, &cancelled, &avg, &last); err != nil {
			rows.Close()
			return nil, err
		}
		m := ensure(id)
		m.Tasks, m.Completed, m.Failed, m.Cancelled, m.AvgDuration, m.LastTaskAt = total, completed, failed, cancelled, avg, last
	}
	rows.Close()

	for _, cq := range []struct {
		sql  string
		dest func(m *agentMetric, n int)
	}{
		{
			sql: `SELECT author_id::text, count(*)::int FROM console_ro.comments
WHERE deleted_at IS NULL AND author_type = 'agent' AND author_id IS NOT NULL
  AND created_at >= now() - make_interval(days => $1)` + wsCond + ` GROUP BY 1`,
			dest: func(m *agentMetric, n int) { m.Comments = n },
		},
		{
			sql: `SELECT actor_id::text, count(*)::int FROM console_ro.activity_log
WHERE actor_type = 'agent' AND actor_id IS NOT NULL
  AND created_at >= now() - make_interval(days => $1)` + wsCond + ` GROUP BY 1`,
			dest: func(m *agentMetric, n int) { m.Actions = n },
		},
	} {
		rows, err := db.Query(ctx, cq.sql, args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id string
			var n int
			if err := rows.Scan(&id, &n); err != nil {
				rows.Close()
				return nil, err
			}
			cq.dest(ensure(id), n)
		}
		rows.Close()
	}
	return out, nil
}

type workspaceMetric struct {
	Tokens           int64
	CostUSD          float64
	UnpricedTokens   int64
	Tasks            int
	Completed        int
	Failed           int
	Cancelled        int
	ActiveUsers      int
	IssuesTotal      int
	IssuesDone       int
	IssuesOpen       int
	IssuesClosed     int
	IssuesCreated    int
	IssuesDonePeriod int
	Comments         int
	Docs             int
	ChatSessions     int
	Attachments      int
	AttachmentBytes  int64
}

func loadWorkspaceMetrics(ctx context.Context, db *pgxpool.Pool, days int, workspaceID string) (map[string]*workspaceMetric, error) {
	out := map[string]*workspaceMetric{}
	ensure := func(id string) *workspaceMetric {
		if v, ok := out[id]; ok {
			return v
		}
		v := &workspaceMetric{}
		out[id] = v
		return v
	}

	f := usageFilter{Days: days, WorkspaceID: workspaceID}
	usage, err := usageByWorkspace(ctx, db, f)
	if err != nil {
		return nil, err
	}
	for _, u := range usage {
		m := ensure(u.ID)
		m.Tokens = u.TotalTokens
		m.CostUSD = u.CostUSD
		m.UnpricedTokens = u.UnpricedTokens
	}

	addCond := func(col string) (string, []any) {
		args := []any{days}
		wsCond := ""
		if workspaceID != "" {
			args = append(args, workspaceID)
			wsCond = fmt.Sprintf(" AND %s = $%d::uuid", col, len(args))
		}
		return wsCond, args
	}

	// Tasks + distinct initiators per workspace.
	if wsCond, args := addCond("workspace_id"); true {
		rows, err := db.Query(ctx, `
SELECT workspace_id::text, count(*)::int,
 count(*) FILTER (WHERE status = 'completed')::int,
 count(*) FILTER (WHERE status = 'failed')::int,
 count(*) FILTER (WHERE status = 'cancelled')::int,
 count(DISTINCT COALESCE(initiator_user_id, originator_user_id))::int
FROM console_ro.tasks
WHERE created_at >= now() - make_interval(days => $1)`+wsCond+`
GROUP BY 1`, args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id string
			var total, completed, failed, cancelled, activeUsers int
			if err := rows.Scan(&id, &total, &completed, &failed, &cancelled, &activeUsers); err != nil {
				rows.Close()
				return nil, err
			}
			m := ensure(id)
			m.Tasks, m.Completed, m.Failed, m.Cancelled, m.ActiveUsers = total, completed, failed, cancelled, activeUsers
		}
		rows.Close()
	}

	// Issue health per workspace (all current issues + period created/done approximations).
	if wsCond, args := addCond("workspace_id"); true {
		rows, err := db.Query(ctx, `
SELECT workspace_id::text,
 count(*)::int,
 count(*) FILTER (WHERE status_category = 'done')::int,
 count(*) FILTER (WHERE status_category IN ('unstarted', 'started'))::int,
 count(*) FILTER (WHERE status_category = 'closed')::int,
 count(*) FILTER (WHERE created_at >= now() - make_interval(days => $1))::int,
 count(*) FILTER (WHERE status_category = 'done' AND updated_at >= now() - make_interval(days => $1))::int
FROM console_ro.issues
WHERE 1 = 1`+wsCond+`
GROUP BY 1`, args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id string
			var total, done, open, closed, createdPeriod, donePeriod int
			if err := rows.Scan(&id, &total, &done, &open, &closed, &createdPeriod, &donePeriod); err != nil {
				rows.Close()
				return nil, err
			}
			m := ensure(id)
			m.IssuesTotal, m.IssuesDone, m.IssuesOpen, m.IssuesClosed = total, done, open, closed
			m.IssuesCreated, m.IssuesDonePeriod = createdPeriod, donePeriod
		}
		rows.Close()
	}

	// Collaboration totals.
	for _, cq := range []struct {
		sql  string
		dest func(m *workspaceMetric, n int)
	}{
		{
			sql: `SELECT workspace_id::text, count(*)::int FROM console_ro.comments
WHERE deleted_at IS NULL AND created_at >= now() - make_interval(days => $1)`,
			dest: func(m *workspaceMetric, n int) { m.Comments = n },
		},
		{
			sql: `SELECT workspace_id::text, count(*)::int FROM console_ro.docs
WHERE created_at >= now() - make_interval(days => $1)`,
			dest: func(m *workspaceMetric, n int) { m.Docs = n },
		},
		{
			sql: `SELECT workspace_id::text, count(*)::int FROM console_ro.chat_sessions
WHERE created_at >= now() - make_interval(days => $1)`,
			dest: func(m *workspaceMetric, n int) { m.ChatSessions = n },
		},
	} {
		wsCond, args := addCond("workspace_id")
		rows, err := db.Query(ctx, cq.sql+wsCond+` GROUP BY 1`, args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id string
			var n int
			if err := rows.Scan(&id, &n); err != nil {
				rows.Close()
				return nil, err
			}
			cq.dest(ensure(id), n)
		}
		rows.Close()
	}

	if wsCond, args := addCond("workspace_id"); true {
		rows, err := db.Query(ctx, `
SELECT workspace_id::text, count(*)::int, COALESCE(sum(size_bytes),0)::bigint
FROM console_ro.attachments
WHERE created_at >= now() - make_interval(days => $1)`+wsCond+`
GROUP BY 1`, args...)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id string
			var n int
			var bytes int64
			if err := rows.Scan(&id, &n, &bytes); err != nil {
				rows.Close()
				return nil, err
			}
			m := ensure(id)
			m.Attachments, m.AttachmentBytes = n, bytes
		}
		rows.Close()
	}
	return out, nil
}

func (s *Server) handleRankings(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	days, rangeKey := parseRankingRange(r)
	workspaceID := uuidParamOrEmpty(r, "workspace_id")

	userMetrics, err := loadUserMetrics(ctx, s.roDB, days, workspaceID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载用户排名失败")
		return
	}
	agentMetrics, err := loadAgentMetrics(ctx, s.roDB, days, workspaceID)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载 Agent 排名失败")
		return
	}
	wsMetrics, err := loadWorkspaceMetrics(ctx, s.roDB, days, "")
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载工作区排名失败")
		return
	}

	// ---------- Workspaces leaderboard ----------
	workspaces := make([]map[string]any, 0)
	{
		rows, err := s.roDB.Query(ctx, `
SELECT id::text, name, slug, description, avatar_url, created_at,
 member_count, agent_count, skill_count, issue_count, project_count,
 runtime_online_count, runtime_count, last_task_at
FROM console_ro.workspaces ORDER BY created_at`)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "加载工作区失败")
			return
		}
		for rows.Next() {
			var id, name, slug string
			var desc, avatar *string
			var createdAt time.Time
			var memberCount, agentCount, skillCount, issueCount, projectCount, runtimeOnline, runtimeTotal int
			var lastTask *time.Time
			if err := rows.Scan(&id, &name, &slug, &desc, &avatar, &createdAt,
				&memberCount, &agentCount, &skillCount, &issueCount, &projectCount,
				&runtimeOnline, &runtimeTotal, &lastTask); err != nil {
				continue
			}
			m := wsMetrics[id]
			if m == nil {
				m = &workspaceMetric{}
			}
			rate := 0.0
			if denom := m.Completed + m.Failed + m.Cancelled; denom > 0 {
				rate = float64(m.Completed) / float64(denom)
			}
			doneRate := 0.0
			if m.IssuesTotal > 0 {
				doneRate = float64(m.IssuesDone) / float64(m.IssuesTotal)
			}
			workspaces = append(workspaces, map[string]any{
				"id": id, "name": name, "slug": slug, "description": desc, "avatar_url": avatar,
				"created_at": createdAt, "last_task_at": lastTask,
				"members": memberCount, "agents": agentCount, "skills": skillCount,
				"issues": issueCount, "projects": projectCount,
				"runtimes_online": runtimeOnline, "runtimes_total": runtimeTotal,
				"tokens": m.Tokens, "cost_usd": m.CostUSD, "unpriced_tokens": m.UnpricedTokens,
				"tasks": m.Tasks, "completed": m.Completed, "failed": m.Failed, "cancelled": m.Cancelled,
				"success_rate": rate, "active_users": m.ActiveUsers,
				"issues_total": m.IssuesTotal, "issues_done": m.IssuesDone, "issues_open": m.IssuesOpen,
				"issues_closed": m.IssuesClosed, "issues_created": m.IssuesCreated,
				"issues_done_period": m.IssuesDonePeriod, "issues_done_rate": doneRate,
				"comments": m.Comments, "docs": m.Docs, "chat_sessions": m.ChatSessions,
				"attachments": m.Attachments, "attachment_bytes": m.AttachmentBytes,
			})
		}
		rows.Close()
	}
	sort.SliceStable(workspaces, func(i, j int) bool {
		a, b := workspaces[i], workspaces[j]
		ta, _ := a["tokens"].(int64)
		tb, _ := b["tokens"].(int64)
		if ta != tb {
			return ta > tb
		}
		ta2, _ := a["tasks"].(int)
		tb2, _ := b["tasks"].(int)
		return ta2 > tb2
	})
	for i := range workspaces {
		workspaces[i]["rank"] = i + 1
	}

	// ---------- Users leaderboard ----------
	users := make([]map[string]any, 0)
	{
		base := map[string]map[string]any{}
		rows, err := s.roDB.Query(ctx, `
SELECT id::text, name, email, avatar_url, created_at, last_active_at, active_days_30d
FROM console_ro.users WHERE deleted_at IS NULL ORDER BY created_at`)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "加载用户失败")
			return
		}
		for rows.Next() {
			var id, name, email string
			var avatar *string
			var createdAt time.Time
			var lastActive *time.Time
			var activeDays int
			if err := rows.Scan(&id, &name, &email, &avatar, &createdAt, &lastActive, &activeDays); err == nil {
				base[id] = map[string]any{
					"id": id, "name": name, "email": email, "avatar_url": avatar,
					"created_at": createdAt, "last_active_at": lastActive, "active_days_30d": activeDays,
				}
			}
		}
		rows.Close()

		memberships := map[string][]map[string]any{}
		if rows, err := s.roDB.Query(ctx, `
SELECT user_id::text, workspace_id::text, workspace_name, role
FROM console_ro.members ORDER BY workspace_name`); err == nil {
			for rows.Next() {
				var uid, wid, wsName, role string
				if rows.Scan(&uid, &wid, &wsName, &role) == nil {
					memberships[uid] = append(memberships[uid], map[string]any{
						"workspace_id": wid, "workspace_name": wsName, "role": role,
					})
				}
			}
			rows.Close()
		}

		// Optional workspace filter: keep only members of that workspace.
		allowed := map[string]bool{}
		if workspaceID != "" {
			if rows, err := s.roDB.Query(ctx, `SELECT user_id::text FROM console_ro.members WHERE workspace_id = $1::uuid`, workspaceID); err == nil {
				for rows.Next() {
					var uid string
					if rows.Scan(&uid) == nil {
						allowed[uid] = true
					}
				}
				rows.Close()
			}
		}

		for id, info := range base {
			if workspaceID != "" && !allowed[id] {
				continue
			}
			m := userMetrics[id]
			if m == nil {
				m = &userMetric{}
			}
			ws := memberships[id]
			if ws == nil {
				ws = []map[string]any{}
			}
			rate := 0.0
			if denom := m.Completed + m.Failed + m.Cancelled; denom > 0 {
				rate = float64(m.Completed) / float64(denom)
			}
			item := map[string]any{
				"tokens": m.Tokens, "cost_usd": m.CostUSD, "unpriced_tokens": m.UnpricedTokens,
				"tasks": m.Tasks, "completed": m.Completed, "failed": m.Failed, "cancelled": m.Cancelled,
				"success_rate": rate, "active_days": m.ActiveDays,
				"issues_created": m.IssuesCreated, "comments": m.Comments, "docs": m.Docs,
				"chat_sessions": m.ChatSessions, "actions": m.Actions, "last_task_at": m.LastTaskAt,
				"workspaces": ws,
			}
			for k, v := range info {
				item[k] = v
			}
			users = append(users, item)
		}
	}
	sort.SliceStable(users, func(i, j int) bool {
		a, b := users[i], users[j]
		ta, _ := a["tokens"].(int64)
		tb, _ := b["tokens"].(int64)
		if ta != tb {
			return ta > tb
		}
		ta2, _ := a["tasks"].(int)
		tb2, _ := b["tasks"].(int)
		if ta2 != tb2 {
			return ta2 > tb2
		}
		na, _ := a["name"].(string)
		nb, _ := b["name"].(string)
		return na < nb
	})
	for i := range users {
		users[i]["rank"] = i + 1
	}

	// ---------- Agents leaderboard ----------
	agents := make([]map[string]any, 0)
	{
		rows, err := s.roDB.Query(ctx, `
SELECT id::text, workspace_id::text, workspace_name, name, description, avatar_url,
 runtime_mode, status, model, visibility, owner_name, runtime_name, runtime_status,
 runtime_provider, created_at, updated_at, archived_at, skill_count,
 assigned_issue_count, done_issue_count
FROM console_ro.agents WHERE archived_at IS NULL
ORDER BY workspace_name, name`)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "加载 Agent 失败")
			return
		}
		for rows.Next() {
			var id, wid, wsName, name, desc, mode, status, visibility string
			var avatar, model, ownerName, runtimeName, runtimeStatus, runtimeProvider *string
			var createdAt, updatedAt time.Time
			var archivedAt *time.Time
			var skillCount, assignedIssues, doneIssues int
			if err := rows.Scan(&id, &wid, &wsName, &name, &desc, &avatar, &mode, &status,
				&model, &visibility, &ownerName, &runtimeName, &runtimeStatus, &runtimeProvider,
				&createdAt, &updatedAt, &archivedAt, &skillCount, &assignedIssues, &doneIssues); err != nil {
				continue
			}
			if workspaceID != "" && wid != workspaceID {
				continue
			}
			m := agentMetrics[id]
			if m == nil {
				m = &agentMetric{}
			}
			rate := 0.0
			if denom := m.Completed + m.Failed + m.Cancelled; denom > 0 {
				rate = float64(m.Completed) / float64(denom)
			}
			agents = append(agents, map[string]any{
				"id": id, "workspace_id": wid, "workspace_name": wsName, "name": name,
				"description": desc, "avatar_url": avatar, "runtime_mode": mode, "status": status,
				"model": model, "visibility": visibility, "owner_name": ownerName,
				"runtime_name": runtimeName, "runtime_status": runtimeStatus,
				"runtime_provider": runtimeProvider, "created_at": createdAt, "updated_at": updatedAt,
				"archived_at": archivedAt, "skill_count": skillCount,
				"assigned_issues": assignedIssues, "done_issues": doneIssues,
				"tokens": m.Tokens, "cost_usd": m.CostUSD, "unpriced_tokens": m.UnpricedTokens,
				"tasks": m.Tasks, "completed": m.Completed, "failed": m.Failed, "cancelled": m.Cancelled,
				"success_rate": rate, "avg_duration_seconds": m.AvgDuration, "last_task_at": m.LastTaskAt,
				"comments": m.Comments, "actions": m.Actions,
			})
		}
		rows.Close()
	}
	sort.SliceStable(agents, func(i, j int) bool {
		a, b := agents[i], agents[j]
		ta, _ := a["tokens"].(int64)
		tb, _ := b["tokens"].(int64)
		if ta != tb {
			return ta > tb
		}
		ta2, _ := a["tasks"].(int)
		tb2, _ := b["tasks"].(int)
		if ta2 != tb2 {
			return ta2 > tb2
		}
		na, _ := a["name"].(string)
		nb, _ := b["name"].(string)
		return na < nb
	})
	for i := range agents {
		agents[i]["rank"] = i + 1
	}

	// ---------- Skills leaderboard ----------
	skills := make([]map[string]any, 0)
	{
		// coverage: tokens/tasks of bound agents in the period
		type skillReach struct {
			tokens int64
			tasks  int
			agents int
		}
		reach := map[string]*skillReach{}
		if rows, err := s.roDB.Query(ctx, `SELECT skill_id::text, agent_id::text, enabled FROM console_ro.agent_skills`); err == nil {
			for rows.Next() {
				var sid, aid string
				var enabled bool
				if rows.Scan(&sid, &aid, &enabled) != nil {
					continue
				}
				r, ok := reach[sid]
				if !ok {
					r = &skillReach{}
					reach[sid] = r
				}
				if am := agentMetrics[aid]; am != nil {
					r.tokens += am.Tokens
					r.tasks += am.Tasks
					if am.Tokens > 0 || am.Tasks > 0 {
						r.agents++
					}
				}
			}
			rows.Close()
		}

		rows, err := s.roDB.Query(ctx, `
SELECT id::text, workspace_id::text, workspace_name, name, description,
 creator_name, created_at, updated_at, revision, visibility,
 file_count, agent_count, enabled_agent_count, version_count,
 content_bytes, files_bytes, total_bytes, line_count
FROM console_ro.skills ORDER BY name`)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "加载 Skill 失败")
			return
		}
		for rows.Next() {
			var id, wid, wsName, name, desc, visibility string
			var creatorName *string
			var createdAt, updatedAt time.Time
			var revision int64
			var fileCount, agentCount, enabledAgentCount, versionCount, contentBytes, lineCount int
			var filesBytes, totalBytes int64
			if err := rows.Scan(&id, &wid, &wsName, &name, &desc, &creatorName,
				&createdAt, &updatedAt, &revision, &visibility,
				&fileCount, &agentCount, &enabledAgentCount, &versionCount,
				&contentBytes, &filesBytes, &totalBytes, &lineCount); err != nil {
				continue
			}
			if workspaceID != "" && wid != workspaceID {
				continue
			}
			r := reach[id]
			if r == nil {
				r = &skillReach{}
			}
			enabledRatio := 0.0
			if agentCount > 0 {
				enabledRatio = float64(enabledAgentCount) / float64(agentCount)
			}
			skills = append(skills, map[string]any{
				"id": id, "workspace_id": wid, "workspace_name": wsName, "name": name,
				"description": desc, "creator_name": creatorName, "created_at": createdAt,
				"updated_at": updatedAt, "revision": revision, "visibility": visibility,
				"file_count": fileCount, "agent_count": agentCount,
				"enabled_agent_count": enabledAgentCount, "enabled_ratio": enabledRatio,
				"version_count": versionCount, "content_bytes": contentBytes,
				"files_bytes": filesBytes, "total_bytes": totalBytes, "line_count": lineCount,
				"bound_agent_tokens": r.tokens, "bound_agent_tasks": r.tasks,
				"active_bound_agents": r.agents,
			})
		}
		rows.Close()
	}
	sort.SliceStable(skills, func(i, j int) bool {
		a, b := skills[i], skills[j]
		ta, _ := a["agent_count"].(int)
		tb, _ := b["agent_count"].(int)
		if ta != tb {
			return ta > tb
		}
		ta2, _ := a["bound_agent_tokens"].(int64)
		tb2, _ := b["bound_agent_tokens"].(int64)
		if ta2 != tb2 {
			return ta2 > tb2
		}
		ta3, _ := a["version_count"].(int)
		tb3, _ := b["version_count"].(int)
		return ta3 > tb3
	})
	for i := range skills {
		skills[i]["rank"] = i + 1
	}

	// ---------- Models leaderboard ----------
	modelRows, err := usageByModel(ctx, s.roDB, usageFilter{Days: days, WorkspaceID: workspaceID})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载模型排名失败")
		return
	}
	models := make([]map[string]any, 0, len(modelRows))
	for i, m := range modelRows {
		models = append(models, map[string]any{
			"rank": i + 1, "id": m.ID + "|" + m.Name, "name": m.Name, "provider": m.ID, "model": m.Name,
			"tokens": m.TotalTokens, "input_tokens": m.InputTokens, "output_tokens": m.OutputTokens,
			"cache_read_tokens": m.CacheReadTokens, "cache_write_tokens": m.CacheWriteTokens,
			"tasks": m.Tasks, "cost_usd": m.CostUSD, "reported_usd": m.ReportedUSD,
			"estimated_usd": m.EstimatedUSD, "unpriced_tokens": m.UnpricedTokens, "priced": m.Priced,
		})
	}

	// ---------- Projects leaderboard ----------
	projects := make([]map[string]any, 0)
	{
		projectTokens := map[string]dimAgg{}
		{
			args := []any{days}
			wsCond := ""
			if workspaceID != "" {
				args = append(args, workspaceID)
				wsCond = fmt.Sprintf(" AND u.workspace_id = $%d::uuid", len(args))
			}
			rows, err := scanDimModelRows(ctx, s.roDB, `
SELECT u.project_id::text, '', '', u.provider, u.model,
 COALESCE(sum(u.input_tokens),0)::bigint, COALESCE(sum(u.output_tokens),0)::bigint,
 COALESCE(sum(u.cache_read_tokens),0)::bigint, COALESCE(sum(u.cache_write_tokens),0)::bigint,
 COALESCE(sum(u.task_count),0)::bigint, COALESCE(sum(u.cost_usd_ticks),0)::bigint
FROM console_ro.usage_events u
WHERE u.created_at >= now() - make_interval(days => $1) AND u.project_id IS NOT NULL`+wsCond+`
GROUP BY 1, u.provider, u.model`, args)
			if err != nil {
				writeError(w, http.StatusInternalServerError, "加载项目用量失败")
				return
			}
			for _, a := range aggregateDim(rows, func(r dimModelRow) (string, string, string, string) {
				return r.ID, r.ID, "", ""
			}) {
				projectTokens[a.ID] = a
			}
		}
		projectTasks := map[string]int{}
		{
			args := []any{days}
			wsCond := ""
			if workspaceID != "" {
				args = append(args, workspaceID)
				wsCond = fmt.Sprintf(" AND t.workspace_id = $%d::uuid", len(args))
			}
			if rows, err := s.roDB.Query(ctx, `
SELECT i.project_id::text, count(*)::int
FROM console_ro.tasks t JOIN console_ro.issues i ON i.id = t.issue_id
WHERE t.created_at >= now() - make_interval(days => $1) AND i.project_id IS NOT NULL`+wsCond+`
GROUP BY 1`, args...); err == nil {
				for rows.Next() {
					var id string
					var n int
					if rows.Scan(&id, &n) == nil {
						projectTasks[id] = n
					}
				}
				rows.Close()
			}
		}
		rows, err := s.roDB.Query(ctx, `
SELECT id::text, workspace_id::text, workspace_name, title, description, status, priority,
 created_at, updated_at, archived_at, issue_count, done_issue_count
FROM console_ro.projects ORDER BY updated_at DESC`)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "加载项目失败")
			return
		}
		for rows.Next() {
			var id, wid, wsName, title, status, priority string
			var desc *string
			var createdAt, updatedAt time.Time
			var archivedAt *time.Time
			var issueCount, doneIssueCount int
			if err := rows.Scan(&id, &wid, &wsName, &title, &desc, &status, &priority,
				&createdAt, &updatedAt, &archivedAt, &issueCount, &doneIssueCount); err != nil {
				continue
			}
			if workspaceID != "" && wid != workspaceID {
				continue
			}
			m := projectTokens[id]
			rate := 0.0
			if issueCount > 0 {
				rate = float64(doneIssueCount) / float64(issueCount)
			}
			projects = append(projects, map[string]any{
				"id": id, "workspace_id": wid, "workspace_name": wsName, "title": title,
				"description": desc, "status": status, "priority": priority,
				"created_at": createdAt, "updated_at": updatedAt, "archived_at": archivedAt,
				"issue_count": issueCount, "done_issue_count": doneIssueCount,
				"open_issue_count": issueCount - doneIssueCount,
				"completion_rate":  rate,
				"tokens":           m.TotalTokens, "cost_usd": m.CostUSD, "unpriced_tokens": m.UnpricedTokens,
				"tasks": projectTasks[id],
			})
		}
		rows.Close()
	}
	sort.SliceStable(projects, func(i, j int) bool {
		a, b := projects[i], projects[j]
		ta, _ := a["tokens"].(int64)
		tb, _ := b["tokens"].(int64)
		if ta != tb {
			return ta > tb
		}
		ta2, _ := a["issue_count"].(int)
		tb2, _ := b["issue_count"].(int)
		return ta2 > tb2
	})
	for i := range projects {
		projects[i]["rank"] = i + 1
	}

	// ---------- Summary for the selected scope ----------
	scopedModels, err := usageByModel(ctx, s.roDB, usageFilter{Days: days, WorkspaceID: workspaceID})
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载概览失败")
		return
	}
	usageTotals := totalsFromModels(scopedModels)

	scopedAgentCount := 0
	for _, a := range agents {
		tasks, _ := a["tasks"].(int)
		tokens, _ := a["tokens"].(int64)
		if tasks > 0 || tokens > 0 {
			scopedAgentCount++
		}
	}
	activeWorkspaces := 0
	for _, wm := range wsMetrics {
		if wm.Tasks > 0 || wm.Tokens > 0 {
			activeWorkspaces++
		}
	}
	var scopedTasks, scopedCompleted, scopedFailed, scopedCancelled int
	{
		args := []any{days}
		wsCond := ""
		if workspaceID != "" {
			args = append(args, workspaceID)
			wsCond = fmt.Sprintf(" AND workspace_id = $%d::uuid", len(args))
		}
		_ = s.roDB.QueryRow(ctx, `
SELECT count(*)::int,
 count(*) FILTER (WHERE status='completed')::int,
 count(*) FILTER (WHERE status='failed')::int,
 count(*) FILTER (WHERE status='cancelled')::int
FROM console_ro.tasks
WHERE created_at >= now() - make_interval(days => $1)`+wsCond, args...).Scan(&scopedTasks, &scopedCompleted, &scopedFailed, &scopedCancelled)
	}
	successRate := 0.0
	if denom := scopedCompleted + scopedFailed + scopedCancelled; denom > 0 {
		successRate = float64(scopedCompleted) / float64(denom)
	}
	var activeUsers int
	if workspaceID != "" {
		_ = s.roDB.QueryRow(ctx, `
SELECT count(DISTINCT COALESCE(initiator_user_id, originator_user_id))::int
FROM console_ro.tasks
WHERE workspace_id = $2::uuid AND created_at >= now() - make_interval(days => $1)`, days, workspaceID).Scan(&activeUsers)
	} else {
		_ = s.roDB.QueryRow(ctx, `
SELECT count(DISTINCT user_id)::int FROM console_ro.client_usage_daily
WHERE activity_date >= current_date - ($1::int - 1)`, days).Scan(&activeUsers)
	}
	if workspaceID != "" {
		activeWorkspaces = 0
		if wm := wsMetrics[workspaceID]; wm != nil && (wm.Tasks > 0 || wm.Tokens > 0) {
			activeWorkspaces = 1
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"days":         days,
		"range":        rangeKey,
		"workspace_id": workspaceID,
		"generated_at": time.Now().UTC(),
		"summary": map[string]any{
			"total_tokens":      usageTotals["total_tokens"],
			"total_cost_usd":    usageTotals["cost_usd"],
			"unpriced_tokens":   usageTotals["unpriced_tokens"],
			"total_tasks":       scopedTasks,
			"completed_tasks":   scopedCompleted,
			"failed_tasks":      scopedFailed,
			"cancelled_tasks":   scopedCancelled,
			"success_rate":      successRate,
			"active_users":      activeUsers,
			"active_agents":     scopedAgentCount,
			"active_workspaces": activeWorkspaces,
		},
		"workspaces": workspaces,
		"users":      users,
		"agents":     agents,
		"skills":     skills,
		"models":     models,
		"projects":   projects,
	})
}
