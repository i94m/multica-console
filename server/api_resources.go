package main

import (
	"net/http"
	"strings"
	"time"
)

type workspaceRow struct {
	ID                 string     `json:"id"`
	Name               string     `json:"name"`
	Slug               string     `json:"slug"`
	Description        *string    `json:"description"`
	AvatarURL          *string    `json:"avatar_url"`
	IssuePrefix        string     `json:"issue_prefix"`
	CreatedAt          time.Time  `json:"created_at"`
	UpdatedAt          time.Time  `json:"updated_at"`
	MemberCount        int        `json:"member_count"`
	AgentCount         int        `json:"agent_count"`
	SkillCount         int        `json:"skill_count"`
	IssueCount         int        `json:"issue_count"`
	ProjectCount       int        `json:"project_count"`
	RuntimeOnlineCount int        `json:"runtime_online_count"`
	RuntimeCount       int        `json:"runtime_count"`
	LastTaskAt         *time.Time `json:"last_task_at"`
}

const workspaceSelect = `
SELECT id::text, name, slug, description, avatar_url, issue_prefix, created_at, updated_at,
 member_count, agent_count, skill_count, issue_count, project_count,
 runtime_online_count, runtime_count, last_task_at
FROM console_ro.workspaces`

func scanWorkspace(rows interface{ Scan(...any) error }) (workspaceRow, error) {
	var w workspaceRow
	err := rows.Scan(&w.ID, &w.Name, &w.Slug, &w.Description, &w.AvatarURL, &w.IssuePrefix,
		&w.CreatedAt, &w.UpdatedAt, &w.MemberCount, &w.AgentCount, &w.SkillCount, &w.IssueCount,
		&w.ProjectCount, &w.RuntimeOnlineCount, &w.RuntimeCount, &w.LastTaskAt)
	return w, err
}

func (s *Server) handleWorkspaces(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	rows, err := s.roDB.Query(ctx, workspaceSelect+` ORDER BY member_count DESC, created_at ASC, id`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载工作区失败")
		return
	}
	items := make([]map[string]any, 0)
	workspaces := make([]workspaceRow, 0)
	for rows.Next() {
		wrow, err := scanWorkspace(rows)
		if err != nil {
			rows.Close()
			writeError(w, http.StatusInternalServerError, "读取工作区失败")
			return
		}
		workspaces = append(workspaces, wrow)
	}
	rows.Close()

	wsMetrics, _ := loadWorkspaceMetrics(ctx, s.roDB, 30, "")

	for _, wr := range workspaces {
		m := wsMetrics[wr.ID]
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
		items = append(items, map[string]any{
			"id": wr.ID, "name": wr.Name, "slug": wr.Slug, "description": wr.Description,
			"avatar_url": wr.AvatarURL, "issue_prefix": wr.IssuePrefix,
			"created_at": wr.CreatedAt, "updated_at": wr.UpdatedAt,
			"member_count": wr.MemberCount, "agent_count": wr.AgentCount,
			"skill_count": wr.SkillCount, "issue_count": wr.IssueCount,
			"project_count": wr.ProjectCount, "runtime_online_count": wr.RuntimeOnlineCount,
			"runtime_count": wr.RuntimeCount, "last_task_at": wr.LastTaskAt,
			"tokens_30d": m.Tokens, "cost_usd_30d": m.CostUSD,
			"unpriced_tokens_30d": m.UnpricedTokens,
			"tasks_30d":           m.Tasks, "tasks_completed_30d": m.Completed,
			"tasks_failed_30d": m.Failed, "tasks_cancelled_30d": m.Cancelled,
			"success_rate_30d": rate, "active_users_30d": m.ActiveUsers,
			"issues_done": m.IssuesDone, "issues_open": m.IssuesOpen,
			"issues_done_rate": doneRate,
			"comments_30d":     m.Comments, "docs_30d": m.Docs,
			"chat_sessions_30d": m.ChatSessions,
			"attachments_30d":   m.Attachments, "attachment_bytes_30d": m.AttachmentBytes,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleWorkspaceDetail(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的工作区 ID")
		return
	}
	wr, err := scanWorkspace(s.roDB.QueryRow(ctx, workspaceSelect+` WHERE id = $1::uuid`, id))
	if err != nil {
		writeError(w, http.StatusNotFound, "工作区不存在")
		return
	}

	members := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT user_id::text, user_name, user_email, user_avatar_url, role, created_at
FROM console_ro.members WHERE workspace_id = $1::uuid ORDER BY
 CASE role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 ELSE 2 END, user_name`, id); err == nil {
		for rows.Next() {
			var uid, name, email, role string
			var avatar *string
			var createdAt time.Time
			if rows.Scan(&uid, &name, &email, &avatar, &role, &createdAt) == nil {
				members = append(members, map[string]any{
					"user_id": uid, "name": name, "email": email, "avatar_url": avatar,
					"role": role, "created_at": createdAt,
				})
			}
		}
		rows.Close()
	}

	agents := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, name, description, avatar_url, runtime_mode, status, model, visibility,
 owner_name, runtime_id::text, runtime_name, runtime_status, created_at, updated_at, archived_at, skill_count,
 assigned_issue_count, done_issue_count
FROM console_ro.agents WHERE workspace_id = $1::uuid
ORDER BY (archived_at IS NOT NULL), name`, id); err == nil {
		for rows.Next() {
			var aid, name, desc, mode, status, visibility string
			var avatar, model, ownerName, runtimeID, runtimeName, runtimeStatus *string
			var createdAt, updatedAt time.Time
			var archivedAt *time.Time
			var skillCount, assignedIssues, doneIssues int
			if rows.Scan(&aid, &name, &desc, &avatar, &mode, &status, &model, &visibility,
				&ownerName, &runtimeID, &runtimeName, &runtimeStatus, &createdAt, &updatedAt, &archivedAt,
				&skillCount, &assignedIssues, &doneIssues) == nil {
				agents = append(agents, map[string]any{
					"id": aid, "name": name, "description": desc, "avatar_url": avatar,
					"runtime_mode": mode, "status": status, "model": model, "visibility": visibility,
					"owner_name": ownerName, "runtime_id": runtimeID, "runtime_name": runtimeName,
					"runtime_status": runtimeStatus, "created_at": createdAt, "updated_at": updatedAt,
					"archived_at": archivedAt, "skill_count": skillCount,
					"assigned_issue_count": assignedIssues, "done_issue_count": doneIssues,
				})
			}
		}
		rows.Close()
	}

	skills := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, name, description, created_by::text, creator_name, created_at, updated_at,
 revision, visibility, file_count, agent_count, enabled_agent_count, version_count,
 content_bytes, files_bytes, total_bytes, line_count
FROM console_ro.skills WHERE workspace_id = $1::uuid ORDER BY updated_at DESC`, id); err == nil {
		for rows.Next() {
			var sid, name, desc, visibility string
			var createdBy, creatorName *string
			var createdAt, updatedAt time.Time
			var revision int64
			var fileCount, agentCount, enabledAgentCount, versionCount, contentBytes, lineCount int
			var filesBytes, totalBytes int64
			if rows.Scan(&sid, &name, &desc, &createdBy, &creatorName, &createdAt, &updatedAt,
				&revision, &visibility, &fileCount, &agentCount, &enabledAgentCount, &versionCount,
				&contentBytes, &filesBytes, &totalBytes, &lineCount) == nil {
				skills = append(skills, map[string]any{
					"id": sid, "name": name, "description": desc, "created_by": createdBy,
					"creator_name": creatorName, "created_at": createdAt, "updated_at": updatedAt,
					"revision": revision, "visibility": visibility, "file_count": fileCount,
					"agent_count": agentCount, "enabled_agent_count": enabledAgentCount,
					"version_count": versionCount, "content_bytes": contentBytes,
					"files_bytes": filesBytes, "total_bytes": totalBytes, "line_count": lineCount,
				})
			}
		}
		rows.Close()
	}

	projects := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, title, description, status, priority, created_at, updated_at, archived_at,
 issue_count, done_issue_count
FROM console_ro.projects WHERE workspace_id = $1::uuid ORDER BY updated_at DESC`, id); err == nil {
		for rows.Next() {
			var pid, title, status, priority string
			var desc *string
			var createdAt, updatedAt time.Time
			var archivedAt *time.Time
			var issueCount, doneIssueCount int
			if rows.Scan(&pid, &title, &desc, &status, &priority, &createdAt, &updatedAt, &archivedAt,
				&issueCount, &doneIssueCount) == nil {
				rate := 0.0
				if issueCount > 0 {
					rate = float64(doneIssueCount) / float64(issueCount)
				}
				projects = append(projects, map[string]any{
					"id": pid, "title": title, "description": desc, "status": status,
					"priority": priority, "created_at": createdAt, "updated_at": updatedAt,
					"archived_at": archivedAt, "issue_count": issueCount,
					"done_issue_count": doneIssueCount, "completion_rate": rate,
				})
			}
		}
		rows.Close()
	}

	runtimes := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, name, custom_name, runtime_mode, provider, status, device_info, last_seen_at,
 owner_name, visibility, created_at
FROM console_ro.runtimes WHERE workspace_id = $1::uuid ORDER BY (status <> 'online'), name`, id); err == nil {
		for rows.Next() {
			var rid, name, mode, provider, status, deviceInfo, visibility string
			var customName, ownerName *string
			var lastSeen *time.Time
			var createdAt time.Time
			if rows.Scan(&rid, &name, &customName, &mode, &provider, &status, &deviceInfo,
				&lastSeen, &ownerName, &visibility, &createdAt) == nil {
				runtimes = append(runtimes, map[string]any{
					"id": rid, "name": name, "custom_name": customName, "runtime_mode": mode,
					"provider": provider, "status": status, "device_info": deviceInfo,
					"last_seen_at": lastSeen, "owner_name": ownerName, "visibility": visibility,
					"created_at": createdAt,
				})
			}
		}
		rows.Close()
	}

	issues := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, number, title, status, priority, project_name, assignee_type, created_at, updated_at, last_activity_at
FROM console_ro.issues WHERE workspace_id = $1::uuid ORDER BY updated_at DESC LIMIT 20`, id); err == nil {
		for rows.Next() {
			var iid, title, status, priority string
			var number int
			var projectName, assigneeType *string
			var createdAt, updatedAt time.Time
			var lastActivity *time.Time
			if rows.Scan(&iid, &number, &title, &status, &priority, &projectName, &assigneeType,
				&createdAt, &updatedAt, &lastActivity) == nil {
				issues = append(issues, map[string]any{
					"id": iid, "number": number, "title": title, "status": status,
					"priority": priority, "project_name": projectName, "assignee_type": assigneeType,
					"created_at": createdAt, "updated_at": updatedAt, "last_activity_at": lastActivity,
				})
			}
		}
		rows.Close()
	}

	f := usageFilter{Days: 30, WorkspaceID: id}
	models, _ := usageByModel(ctx, s.roDB, f)
	series, _ := usageDaily(ctx, s.roDB, f)
	byAgent, _ := usageByAgent(ctx, s.roDB, f)

	wsMetrics, _ := loadWorkspaceMetrics(ctx, s.roDB, 30, id)
	wm := wsMetrics[id]
	if wm == nil {
		wm = &workspaceMetric{}
	}
	doneRate := 0.0
	if wm.IssuesTotal > 0 {
		doneRate = float64(wm.IssuesDone) / float64(wm.IssuesTotal)
	}
	wsTaskRate := 0.0
	if denom := wm.Completed + wm.Failed + wm.Cancelled; denom > 0 {
		wsTaskRate = float64(wm.Completed) / float64(denom)
	}
	issueCategories := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT status_category, count(*)::int FROM console_ro.issues
WHERE workspace_id = $1::uuid GROUP BY 1 ORDER BY 2 DESC`, id); err == nil {
		for rows.Next() {
			var category string
			var n int
			if rows.Scan(&category, &n) == nil {
				issueCategories = append(issueCategories, map[string]any{"category": category, "count": n})
			}
		}
		rows.Close()
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"workspace": wr,
		"members":   members,
		"agents":    agents,
		"skills":    skills,
		"projects":  projects,
		"runtimes":  runtimes,
		"issues":    issues,
		"issue_summary": map[string]any{
			"total": wm.IssuesTotal, "done": wm.IssuesDone, "open": wm.IssuesOpen,
			"closed": wm.IssuesClosed, "done_rate": doneRate,
			"created_30d": wm.IssuesCreated, "done_30d": wm.IssuesDonePeriod,
			"by_category": issueCategories,
		},
		"collab": map[string]any{
			"comments_30d": wm.Comments, "docs_30d": wm.Docs, "chat_sessions_30d": wm.ChatSessions,
			"attachments_30d": wm.Attachments, "attachment_bytes_30d": wm.AttachmentBytes,
			"active_users_30d": wm.ActiveUsers, "tasks_30d": wm.Tasks,
			"tasks_completed_30d": wm.Completed, "tasks_failed_30d": wm.Failed,
			"tasks_cancelled_30d": wm.Cancelled, "success_rate_30d": wsTaskRate,
		},
		"usage_totals":   totalsFromModels(models),
		"usage_series":   series,
		"usage_by_model": models,
		"usage_by_agent": byAgent,
	})
}

type userRow struct {
	ID                string     `json:"id"`
	Name              string     `json:"name"`
	Email             string     `json:"email"`
	AvatarURL         *string    `json:"avatar_url"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
	OnboardedAt       *time.Time `json:"onboarded_at"`
	Language          *string    `json:"language"`
	Timezone          *string    `json:"timezone"`
	DeletedAt         *time.Time `json:"deleted_at"`
	LastActiveAt      *time.Time `json:"last_active_at"`
	LastClientType    *string    `json:"last_client_type"`
	LastClientVersion *string    `json:"last_client_version"`
	LastOS            *string    `json:"last_os"`
	LastRuntimeCount  *int       `json:"last_runtime_count"`
	ActiveDays30d     int        `json:"active_days_30d"`
}

const userSelect = `
SELECT id::text, name, email, avatar_url, created_at, updated_at, onboarded_at, language, timezone,
 deleted_at, last_active_at, last_client_type, last_client_version, last_os, last_runtime_count, active_days_30d
FROM console_ro.users`

func scanUser(row interface{ Scan(...any) error }) (userRow, error) {
	var u userRow
	err := row.Scan(&u.ID, &u.Name, &u.Email, &u.AvatarURL, &u.CreatedAt, &u.UpdatedAt,
		&u.OnboardedAt, &u.Language, &u.Timezone, &u.DeletedAt, &u.LastActiveAt,
		&u.LastClientType, &u.LastClientVersion, &u.LastOS, &u.LastRuntimeCount, &u.ActiveDays30d)
	return u, err
}

func (s *Server) handleUsers(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	rows, err := s.roDB.Query(ctx, userSelect+` ORDER BY last_active_at DESC NULLS LAST, created_at`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载用户失败")
		return
	}
	users := make([]userRow, 0)
	for rows.Next() {
		u, err := scanUser(rows)
		if err != nil {
			rows.Close()
			writeError(w, http.StatusInternalServerError, "读取用户失败")
			return
		}
		users = append(users, u)
	}
	rows.Close()

	type membership struct {
		WorkspaceID   string    `json:"workspace_id"`
		WorkspaceName string    `json:"workspace_name"`
		WorkspaceSlug string    `json:"workspace_slug"`
		Role          string    `json:"role"`
		CreatedAt     time.Time `json:"created_at"`
	}
	memberships := map[string][]membership{}
	if rows, err := s.roDB.Query(ctx, `
SELECT user_id::text, workspace_id::text, workspace_name, workspace_slug, role, created_at
FROM console_ro.members ORDER BY workspace_name`); err == nil {
		for rows.Next() {
			var uid string
			var m membership
			if rows.Scan(&uid, &m.WorkspaceID, &m.WorkspaceName, &m.WorkspaceSlug, &m.Role, &m.CreatedAt) == nil {
				memberships[uid] = append(memberships[uid], m)
			}
		}
		rows.Close()
	}

	type taskStat struct {
		Total, Completed, Failed, Cancelled int
		LastTaskAt                          *time.Time
	}
	taskStats := map[string]taskStat{}
	if rows, err := s.roDB.Query(ctx, `
SELECT COALESCE(initiator_user_id, originator_user_id)::text,
 count(*)::int,
 count(*) FILTER (WHERE status='completed')::int,
 count(*) FILTER (WHERE status='failed')::int,
 count(*) FILTER (WHERE status='cancelled')::int,
 max(created_at)
FROM console_ro.tasks
WHERE created_at >= now() - interval '30 days' AND COALESCE(initiator_user_id, originator_user_id) IS NOT NULL
GROUP BY 1`); err == nil {
		for rows.Next() {
			var uid string
			var ts taskStat
			if rows.Scan(&uid, &ts.Total, &ts.Completed, &ts.Failed, &ts.Cancelled, &ts.LastTaskAt) == nil {
				taskStats[uid] = ts
			}
		}
		rows.Close()
	}

	userMetrics, _ := loadUserMetrics(ctx, s.roDB, 30, "")
	items := make([]map[string]any, 0, len(users))
	for _, u := range users {
		ws := memberships[u.ID]
		if ws == nil {
			ws = []membership{}
		}
		ts := taskStats[u.ID]
		um := userMetrics[u.ID]
		if um == nil {
			um = &userMetric{}
		}
		rate := 0.0
		if denom := um.Completed + um.Failed + um.Cancelled; denom > 0 {
			rate = float64(um.Completed) / float64(denom)
		}
		items = append(items, map[string]any{
			"id": u.ID, "name": u.Name, "email": u.Email, "avatar_url": u.AvatarURL,
			"created_at": u.CreatedAt, "updated_at": u.UpdatedAt, "onboarded_at": u.OnboardedAt,
			"language": u.Language, "timezone": u.Timezone, "deleted_at": u.DeletedAt,
			"last_active_at": u.LastActiveAt, "last_client_type": u.LastClientType,
			"last_client_version": u.LastClientVersion, "last_os": u.LastOS,
			"last_runtime_count": u.LastRuntimeCount, "active_days_30d": u.ActiveDays30d,
			"workspaces": ws,
			"tasks_30d":  ts.Total, "tasks_completed_30d": ts.Completed,
			"tasks_failed_30d": ts.Failed, "tasks_cancelled_30d": ts.Cancelled,
			"last_task_at": ts.LastTaskAt,
			"tokens_30d":   um.Tokens, "cost_usd_30d": um.CostUSD,
			"unpriced_tokens_30d": um.UnpricedTokens, "success_rate_30d": rate,
			"comments_30d": um.Comments, "docs_30d": um.Docs,
			"issues_created_30d": um.IssuesCreated, "chat_sessions_30d": um.ChatSessions,
			"actions_30d": um.Actions,
		})
	}
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleUserDetail(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的用户 ID")
		return
	}
	u, err := scanUser(s.roDB.QueryRow(ctx, userSelect+` WHERE id = $1::uuid`, id))
	if err != nil {
		writeError(w, http.StatusNotFound, "用户不存在")
		return
	}

	members := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT workspace_id::text, workspace_name, workspace_slug, role, created_at
FROM console_ro.members WHERE user_id = $1::uuid ORDER BY workspace_name`, id); err == nil {
		for rows.Next() {
			var wid, name, slug, role string
			var createdAt time.Time
			if rows.Scan(&wid, &name, &slug, &role, &createdAt) == nil {
				members = append(members, map[string]any{
					"workspace_id": wid, "workspace_name": name, "workspace_slug": slug,
					"role": role, "created_at": createdAt,
				})
			}
		}
		rows.Close()
	}

	activity := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT activity_date::text, client_type, client_version, os, workspace_name,
 first_active_at, last_active_at, runtime_count, online_count, offline_count
FROM console_ro.client_usage_daily WHERE user_id = $1::uuid
ORDER BY activity_date DESC, last_active_at DESC LIMIT 60`, id); err == nil {
		for rows.Next() {
			var day, clientType, version, os string
			var wsName *string
			var first, last time.Time
			var runtimeCount, onlineCount, offlineCount *int
			if rows.Scan(&day, &clientType, &version, &os, &wsName, &first, &last,
				&runtimeCount, &onlineCount, &offlineCount) == nil {
				activity = append(activity, map[string]any{
					"activity_date": day, "client_type": clientType, "client_version": version,
					"os": os, "workspace_name": wsName, "first_active_at": first,
					"last_active_at": last, "runtime_count": runtimeCount,
					"online_count": onlineCount, "offline_count": offlineCount,
				})
			}
		}
		rows.Close()
	}

	tasks := make([]map[string]any, 0)
	var tasks30d, completed30d, failed30d, cancelled30d int
	if err := s.roDB.QueryRow(ctx, `
SELECT count(*)::int,
 count(*) FILTER (WHERE status='completed')::int,
 count(*) FILTER (WHERE status='failed')::int,
 count(*) FILTER (WHERE status='cancelled')::int
FROM console_ro.tasks
WHERE COALESCE(initiator_user_id, originator_user_id) = $1::uuid
 AND created_at >= now() - interval '30 days'`, id).Scan(&tasks30d, &completed30d, &failed30d, &cancelled30d); err != nil {
		// ignore
	}
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, agent_id::text, agent_name, workspace_name, status, failure_reason,
 created_at, started_at, completed_at, duration_seconds, trigger_summary
FROM console_ro.tasks
WHERE COALESCE(initiator_user_id, originator_user_id) = $1::uuid
ORDER BY created_at DESC LIMIT 20`, id); err == nil {
		for rows.Next() {
			var tid, aid, agentName, wsName, status string
			var failureReason, triggerSummary *string
			var createdAt time.Time
			var startedAt, completedAt *time.Time
			var duration *int64
			if rows.Scan(&tid, &aid, &agentName, &wsName, &status, &failureReason,
				&createdAt, &startedAt, &completedAt, &duration, &triggerSummary) == nil {
				tasks = append(tasks, map[string]any{
					"id": tid, "agent_id": aid, "agent_name": agentName, "workspace_name": wsName,
					"status": status, "failure_reason": failureReason, "created_at": createdAt,
					"started_at": startedAt, "completed_at": completedAt, "duration_seconds": duration,
					"trigger_summary": triggerSummary,
				})
			}
		}
		rows.Close()
	}

	userMetrics, _ := loadUserMetrics(ctx, s.roDB, 30, "")
	um := userMetrics[id]
	if um == nil {
		um = &userMetric{}
	}
	userRate := 0.0
	if denom := um.Completed + um.Failed + um.Cancelled; denom > 0 {
		userRate = float64(um.Completed) / float64(denom)
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"user": u, "workspaces": members, "activity": activity, "tasks": tasks,
		"task_stats_30d": map[string]any{
			"total": tasks30d, "completed": completed30d, "failed": failed30d, "cancelled": cancelled30d,
		},
		"contributions": map[string]any{
			"tokens_30d": um.Tokens, "cost_usd_30d": um.CostUSD,
			"unpriced_tokens_30d": um.UnpricedTokens, "success_rate_30d": userRate,
			"active_days_30d": um.ActiveDays, "issues_created_30d": um.IssuesCreated,
			"comments_30d": um.Comments, "docs_30d": um.Docs,
			"chat_sessions_30d": um.ChatSessions, "actions_30d": um.Actions,
			"last_task_at": um.LastTaskAt,
		},
	})
}

func (s *Server) handleAgents(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	where := []string{"kind = 'user'"}
	args := []any{}
	if ws := uuidParamOrEmpty(r, "workspace_id"); ws != "" {
		args = append(args, ws)
		where = append(where, "workspace_id = $"+itoa(len(args))+"::uuid")
	}
	if status := queryParam(r, "status"); status != "" {
		args = append(args, status)
		where = append(where, "status = $"+itoa(len(args)))
	}
	if v := queryParam(r, "archived"); v == "0" {
		where = append(where, "archived_at IS NULL")
	} else if v == "1" {
		where = append(where, "archived_at IS NOT NULL")
	}
	search := strings.TrimSpace(queryParam(r, "search"))
	if search != "" {
		args = append(args, "%"+search+"%")
		where = append(where, "(name ILIKE $"+itoa(len(args))+" OR COALESCE(description,'') ILIKE $"+itoa(len(args))+" OR workspace_name ILIKE $"+itoa(len(args))+")")
	}

	rows, err := s.roDB.Query(ctx, `
SELECT id::text, workspace_id::text, workspace_name, name, description, avatar_url,
 runtime_mode, status, model, thinking_level, visibility, permission_mode, kind,
 owner_id::text, owner_name, runtime_id::text, runtime_name, runtime_status, runtime_provider,
 created_at, updated_at, archived_at, skill_count, assigned_issue_count, done_issue_count
FROM console_ro.agents WHERE `+strings.Join(where, " AND ")+`
ORDER BY (archived_at IS NOT NULL), workspace_name, name`, args...)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载 Agent 失败")
		return
	}

	agentMetrics, _ := loadAgentMetrics(ctx, s.roDB, 30, "")

	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, wid, wsName, name, desc, mode, status, visibility, permissionMode, kind string
		var avatar, model, thinking, ownerID, ownerName, runtimeID, runtimeName, runtimeStatus, runtimeProvider *string
		var createdAt, updatedAt time.Time
		var archivedAt *time.Time
		var skillCount, assignedIssues, doneIssues int
		if err := rows.Scan(&id, &wid, &wsName, &name, &desc, &avatar, &mode, &status, &model,
			&thinking, &visibility, &permissionMode, &kind, &ownerID, &ownerName, &runtimeID,
			&runtimeName, &runtimeStatus, &runtimeProvider, &createdAt, &updatedAt, &archivedAt,
			&skillCount, &assignedIssues, &doneIssues); err != nil {
			continue
		}
		m := agentMetrics[id]
		if m == nil {
			m = &agentMetric{}
		}
		rate := 0.0
		denom := m.Completed + m.Failed + m.Cancelled
		if denom > 0 {
			rate = float64(m.Completed) / float64(denom)
		}
		items = append(items, map[string]any{
			"id": id, "workspace_id": wid, "workspace_name": wsName, "name": name,
			"description": desc, "avatar_url": avatar, "runtime_mode": mode, "status": status,
			"model": model, "thinking_level": thinking, "visibility": visibility,
			"permission_mode": permissionMode, "kind": kind, "owner_id": ownerID,
			"owner_name": ownerName, "runtime_id": runtimeID, "runtime_name": runtimeName,
			"runtime_status": runtimeStatus, "runtime_provider": runtimeProvider,
			"created_at": createdAt, "updated_at": updatedAt, "archived_at": archivedAt,
			"skill_count":          skillCount,
			"assigned_issue_count": assignedIssues, "done_issue_count": doneIssues,
			"tasks_30d": m.Tasks, "completed_30d": m.Completed, "failed_30d": m.Failed,
			"cancelled_30d": m.Cancelled, "success_rate": rate,
			"avg_duration_seconds": m.AvgDuration, "last_task_at": m.LastTaskAt,
			"tokens_30d": m.Tokens, "cost_usd_30d": m.CostUSD,
			"unpriced_tokens_30d": m.UnpricedTokens,
			"comments_30d":        m.Comments, "actions_30d": m.Actions,
		})
	}
	rows.Close()
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleAgentDetail(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的 Agent ID")
		return
	}
	agent := map[string]any{}
	var aid, wid, wsName, name, desc, mode, status, visibility, permissionMode, kind string
	var avatar, model, thinking, ownerID, ownerName, runtimeID, runtimeName, runtimeStatus, runtimeProvider *string
	var createdAt, updatedAt time.Time
	var archivedAt *time.Time
	var skillCount, assignedIssues, doneIssues int
	err := s.roDB.QueryRow(ctx, `
SELECT id::text, workspace_id::text, workspace_name, name, description, avatar_url,
 runtime_mode, status, model, thinking_level, visibility, permission_mode, kind,
 owner_id::text, owner_name, runtime_id::text, runtime_name, runtime_status, runtime_provider,
 created_at, updated_at, archived_at, skill_count, assigned_issue_count, done_issue_count
FROM console_ro.agents WHERE id = $1::uuid`, id).Scan(
		&aid, &wid, &wsName, &name, &desc, &avatar, &mode, &status, &model,
		&thinking, &visibility, &permissionMode, &kind, &ownerID, &ownerName, &runtimeID,
		&runtimeName, &runtimeStatus, &runtimeProvider, &createdAt, &updatedAt, &archivedAt,
		&skillCount, &assignedIssues, &doneIssues)
	if err != nil {
		writeError(w, http.StatusNotFound, "Agent 不存在")
		return
	}
	agent = map[string]any{
		"id": aid, "workspace_id": wid, "workspace_name": wsName, "name": name,
		"description": desc, "avatar_url": avatar, "runtime_mode": mode, "status": status,
		"model": model, "thinking_level": thinking, "visibility": visibility,
		"permission_mode": permissionMode, "kind": kind, "owner_id": ownerID,
		"owner_name": ownerName, "runtime_id": runtimeID, "runtime_name": runtimeName,
		"runtime_status": runtimeStatus, "runtime_provider": runtimeProvider,
		"created_at": createdAt, "updated_at": updatedAt, "archived_at": archivedAt,
		"skill_count":          skillCount,
		"assigned_issue_count": assignedIssues, "done_issue_count": doneIssues,
	}

	var total, completed, failed, cancelled int
	var avgDuration *float64
	var lastTaskAt *time.Time
	_ = s.roDB.QueryRow(ctx, `
SELECT count(*)::int,
 count(*) FILTER (WHERE status='completed')::int,
 count(*) FILTER (WHERE status='failed')::int,
 count(*) FILTER (WHERE status='cancelled')::int,
 avg(duration_seconds) FILTER (WHERE duration_seconds > 0)::float8,
 max(created_at)
FROM console_ro.tasks WHERE agent_id = $1::uuid AND created_at >= now() - interval '30 days'`, id).Scan(
		&total, &completed, &failed, &cancelled, &avgDuration, &lastTaskAt)
	rate := 0.0
	if total > 0 {
		rate = float64(completed) / float64(completed+failed+cancelled)
	}

	f := usageFilter{Days: 30, AgentID: id}
	models, _ := usageByModel(ctx, s.roDB, f)
	series, _ := usageDaily(ctx, s.roDB, f)

	skills := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT s.id::text, s.name, s.description, ask.enabled
FROM console_ro.agent_skills ask JOIN console_ro.skills s ON s.id = ask.skill_id
WHERE ask.agent_id = $1::uuid ORDER BY s.name`, id); err == nil {
		for rows.Next() {
			var sid, sname, sdesc string
			var enabled bool
			if rows.Scan(&sid, &sname, &sdesc, &enabled) == nil {
				skills = append(skills, map[string]any{
					"id": sid, "name": sname, "description": sdesc, "enabled": enabled,
				})
			}
		}
		rows.Close()
	}

	tasks := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, workspace_name, status, failure_reason, created_at, started_at, completed_at,
 duration_seconds, trigger_summary, issue_id::text
FROM console_ro.tasks WHERE agent_id = $1::uuid ORDER BY created_at DESC LIMIT 25`, id); err == nil {
		for rows.Next() {
			var tid, wsName, status string
			var failureReason, triggerSummary, issueID *string
			var cAt time.Time
			var sAt, fAt *time.Time
			var dur *int64
			if rows.Scan(&tid, &wsName, &status, &failureReason, &cAt, &sAt, &fAt, &dur, &triggerSummary, &issueID) == nil {
				tasks = append(tasks, map[string]any{
					"id": tid, "workspace_name": wsName, "status": status,
					"failure_reason": failureReason, "created_at": cAt, "started_at": sAt,
					"completed_at": fAt, "duration_seconds": dur,
					"trigger_summary": triggerSummary, "issue_id": issueID,
				})
			}
		}
		rows.Close()
	}

	agentMetrics, _ := loadAgentMetrics(ctx, s.roDB, 30, "")
	am := agentMetrics[id]
	if am == nil {
		am = &agentMetric{}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"agent": agent,
		"stats": map[string]any{
			"tasks_30d": total, "completed_30d": completed, "failed_30d": failed,
			"cancelled_30d": cancelled, "success_rate": rate,
			"avg_duration_seconds": avgDuration, "last_task_at": lastTaskAt,
		},
		"contributions": map[string]any{
			"comments_30d": am.Comments, "actions_30d": am.Actions,
			"assigned_issue_count": assignedIssues, "done_issue_count": doneIssues,
		},
		"usage_totals":   totalsFromModels(models),
		"usage_series":   series,
		"usage_by_model": models,
		"skills":         skills,
		"recent_tasks":   tasks,
	})
}

func (s *Server) handleSkills(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	where := []string{"1=1"}
	args := []any{}
	if ws := uuidParamOrEmpty(r, "workspace_id"); ws != "" {
		args = append(args, ws)
		where = append(where, "workspace_id = $"+itoa(len(args))+"::uuid")
	}
	search := strings.TrimSpace(queryParam(r, "search"))
	if search != "" {
		args = append(args, "%"+search+"%")
		where = append(where, "(name ILIKE $"+itoa(len(args))+" OR description ILIKE $"+itoa(len(args))+" OR workspace_name ILIKE $"+itoa(len(args))+")")
	}
	rows, err := s.roDB.Query(ctx, `
SELECT id::text, workspace_id::text, workspace_name, name, description, created_by::text,
 creator_name, created_at, updated_at, revision, visibility, file_count, agent_count,
 enabled_agent_count, version_count, content_bytes, files_bytes, total_bytes, line_count
FROM console_ro.skills WHERE `+strings.Join(where, " AND ")+`
ORDER BY updated_at DESC`, args...)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载 Skill 失败")
		return
	}
	items := make([]map[string]any, 0)
	for rows.Next() {
		var id, wid, wsName, name, desc, visibility string
		var createdBy, creatorName *string
		var createdAt, updatedAt time.Time
		var revision int64
		var fileCount, agentCount, enabledAgentCount, versionCount, contentBytes, lineCount int
		var filesBytes, totalBytes int64
		if rows.Scan(&id, &wid, &wsName, &name, &desc, &createdBy, &creatorName,
			&createdAt, &updatedAt, &revision, &visibility, &fileCount, &agentCount,
			&enabledAgentCount, &versionCount, &contentBytes, &filesBytes, &totalBytes, &lineCount) == nil {
			items = append(items, map[string]any{
				"id": id, "workspace_id": wid, "workspace_name": wsName, "name": name,
				"description": desc, "created_by": createdBy, "creator_name": creatorName,
				"created_at": createdAt, "updated_at": updatedAt, "revision": revision,
				"visibility": visibility, "file_count": fileCount, "agent_count": agentCount,
				"enabled_agent_count": enabledAgentCount, "version_count": versionCount,
				"content_bytes": contentBytes, "files_bytes": filesBytes,
				"total_bytes": totalBytes, "line_count": lineCount,
			})
		}
	}
	rows.Close()
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleSkillDetail(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的 Skill ID")
		return
	}
	var sid, wid, wsName, name, desc, content, visibility string
	var createdBy, creatorName *string
	var createdAt, updatedAt time.Time
	var revision int64
	var fileCount, agentCount, enabledAgentCount, versionCount, contentBytes, lineCount int
	var filesBytes, totalBytes int64
	err := s.roDB.QueryRow(ctx, `
SELECT id::text, workspace_id::text, workspace_name, name, description, content,
 created_by::text, creator_name, created_at, updated_at, revision, visibility, file_count, agent_count,
 enabled_agent_count, version_count, content_bytes, files_bytes, total_bytes, line_count
FROM console_ro.skills WHERE id = $1::uuid`, id).Scan(
		&sid, &wid, &wsName, &name, &desc, &content, &createdBy, &creatorName,
		&createdAt, &updatedAt, &revision, &visibility, &fileCount, &agentCount,
		&enabledAgentCount, &versionCount, &contentBytes, &filesBytes, &totalBytes, &lineCount)
	if err != nil {
		writeError(w, http.StatusNotFound, "Skill 不存在")
		return
	}
	files := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, path, content, updated_at FROM console_ro.skill_files WHERE skill_id = $1::uuid ORDER BY path`, id); err == nil {
		for rows.Next() {
			var fid, path, fcontent string
			var updatedAt time.Time
			if rows.Scan(&fid, &path, &fcontent, &updatedAt) == nil {
				files = append(files, map[string]any{
					"id": fid, "path": path, "content": fcontent, "updated_at": updatedAt,
				})
			}
		}
		rows.Close()
	}
	agents := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT ask.agent_id::text, ask.agent_name, ask.enabled, a.archived_at
FROM console_ro.agent_skills ask LEFT JOIN console_ro.agents a ON a.id = ask.agent_id
WHERE ask.skill_id = $1::uuid ORDER BY ask.agent_name`, id); err == nil {
		for rows.Next() {
			var aid, aname string
			var enabled bool
			var archivedAt *time.Time
			if rows.Scan(&aid, &aname, &enabled, &archivedAt) == nil {
				agents = append(agents, map[string]any{
					"id": aid, "name": aname, "enabled": enabled, "archived_at": archivedAt,
				})
			}
		}
		rows.Close()
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"skill": map[string]any{
			"id": sid, "workspace_id": wid, "workspace_name": wsName, "name": name,
			"description": desc, "content": content, "created_by": createdBy,
			"creator_name": creatorName, "created_at": createdAt, "updated_at": updatedAt,
			"revision": revision, "visibility": visibility, "file_count": fileCount,
			"agent_count": agentCount, "enabled_agent_count": enabledAgentCount,
			"version_count": versionCount, "content_bytes": contentBytes,
			"files_bytes": filesBytes, "total_bytes": totalBytes, "line_count": lineCount,
		},
		"files":  files,
		"agents": agents,
	})
}

func (s *Server) handleRuntimes(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	rows, err := s.roDB.Query(ctx, `
SELECT id::text, workspace_id::text, workspace_name, daemon_id, name, custom_name,
 runtime_mode, provider, status, device_info, last_seen_at, owner_id::text, owner_name,
 visibility, created_at, updated_at
FROM console_ro.runtimes ORDER BY (status <> 'online'), workspace_name, name`)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载 Runtime 失败")
		return
	}

	type runtimeStat struct {
		Tasks  int
		Tokens int64
	}
	stats := map[string]runtimeStat{}
	if rows2, err := s.roDB.Query(ctx, `
SELECT runtime_id::text, count(*)::int FROM console_ro.tasks
WHERE created_at >= now() - interval '30 days' AND runtime_id IS NOT NULL GROUP BY 1`); err == nil {
		for rows2.Next() {
			var id string
			var n int
			if rows2.Scan(&id, &n) == nil {
				st := stats[id]
				st.Tasks = n
				stats[id] = st
			}
		}
		rows2.Close()
	}
	if rows2, err := s.roDB.Query(ctx, `
SELECT runtime_id::text, COALESCE(sum(input_tokens + output_tokens + cache_read_tokens + cache_write_tokens),0)::bigint
FROM console_ro.usage_events WHERE created_at >= now() - interval '30 days' GROUP BY 1`); err == nil {
		for rows2.Next() {
			var id string
			var tok int64
			if rows2.Scan(&id, &tok) == nil {
				st := stats[id]
				st.Tokens = tok
				stats[id] = st
			}
		}
		rows2.Close()
	}

	items := make([]map[string]any, 0)
	for rows.Next() {
		var rid, wid, wsName, name, mode, provider, status, deviceInfo, visibility string
		var daemonID, customName, ownerID, ownerName *string
		var lastSeen *time.Time
		var createdAt, updatedAt time.Time
		if rows.Scan(&rid, &wid, &wsName, &daemonID, &name, &customName, &mode, &provider,
			&status, &deviceInfo, &lastSeen, &ownerID, &ownerName, &visibility, &createdAt, &updatedAt) == nil {
			st := stats[rid]
			items = append(items, map[string]any{
				"id": rid, "workspace_id": wid, "workspace_name": wsName, "daemon_id": daemonID,
				"name": name, "custom_name": customName, "runtime_mode": mode, "provider": provider,
				"status": status, "device_info": deviceInfo, "last_seen_at": lastSeen,
				"owner_id": ownerID, "owner_name": ownerName, "visibility": visibility,
				"created_at": createdAt, "updated_at": updatedAt,
				"tasks_30d": st.Tasks, "tokens_30d": st.Tokens,
			})
		}
	}
	rows.Close()
	writeJSON(w, http.StatusOK, map[string]any{"items": items})
}

func (s *Server) handleSystem(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	start := time.Now()
	_ = s.roDB.Ping(ctx)
	latency := time.Since(start).Milliseconds()

	var dbSize int64
	_ = s.roDB.QueryRow(ctx, `SELECT pg_database_size(current_database())::bigint`).Scan(&dbSize)

	var watermark, lastFinished *time.Time
	var lastRows int
	var lastError *string
	_ = s.roDB.QueryRow(ctx, `
SELECT watermark_at, last_run_finished_at, last_run_rows, last_error
FROM console_ro.rollup_state ORDER BY id LIMIT 1`).Scan(&watermark, &lastFinished, &lastRows, &lastError)

	writeJSON(w, http.StatusOK, map[string]any{
		"version":       s.version,
		"server_time":   time.Now().UTC(),
		"db_size_bytes": dbSize,
		"db_latency_ms": latency,
		"rollup": map[string]any{
			"watermark_at": watermark, "last_run_finished_at": lastFinished,
			"last_run_rows": lastRows, "last_error": lastError,
		},
	})
}

func itoa(n int) string {
	if n == 0 {
		return "0"
	}
	neg := n < 0
	if neg {
		n = -n
	}
	buf := [20]byte{}
	i := len(buf)
	for n > 0 {
		i--
		buf[i] = byte('0' + n%10)
		n /= 10
	}
	if neg {
		i--
		buf[i] = '-'
	}
	return string(buf[i:])
}
