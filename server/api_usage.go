package main

import (
	"net/http"
)

func (s *Server) handleUsage(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	f := usageFilter{
		Days:        parseDays(r),
		WorkspaceID: uuidParamOrEmpty(r, "workspace_id"),
		AgentID:     uuidParamOrEmpty(r, "agent_id"),
		Provider:    queryParam(r, "provider"),
		Model:       queryParam(r, "model"),
	}

	models, err := usageByModel(ctx, s.roDB, f)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载用量失败")
		return
	}
	byWorkspace, err := usageByWorkspace(ctx, s.roDB, f)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载工作区用量失败")
		return
	}
	byProvider, err := usageByProvider(ctx, s.roDB, f)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载 Provider 用量失败")
		return
	}
	byAgent, err := usageByAgent(ctx, s.roDB, f)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载 Agent 用量失败")
		return
	}
	series, err := usageDaily(ctx, s.roDB, f)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "加载趋势失败")
		return
	}

	type option struct {
		ID            string `json:"id,omitempty"`
		Name          string `json:"name"`
		Provider      string `json:"provider,omitempty"`
		Model         string `json:"model,omitempty"`
		WorkspaceName string `json:"workspace_name,omitempty"`
	}
	options := map[string]any{}
	workspaces := make([]option, 0)
	if rows, err := s.roDB.Query(ctx, `SELECT id::text, name FROM console_ro.workspaces ORDER BY name`); err == nil {
		for rows.Next() {
			var o option
			if rows.Scan(&o.ID, &o.Name) == nil {
				workspaces = append(workspaces, o)
			}
		}
		rows.Close()
	}
	options["workspaces"] = workspaces

	providers := make([]string, 0)
	if rows, err := s.roDB.Query(ctx, `SELECT DISTINCT provider FROM console_ro.usage_events ORDER BY 1`); err == nil {
		for rows.Next() {
			var p string
			if rows.Scan(&p) == nil {
				providers = append(providers, p)
			}
		}
		rows.Close()
	}
	options["providers"] = providers

	modelList := make([]option, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT DISTINCT provider, model FROM console_ro.usage_events ORDER BY 1, 2`); err == nil {
		for rows.Next() {
			var o option
			if rows.Scan(&o.Provider, &o.Model) == nil {
				o.Name = o.Model
				modelList = append(modelList, o)
			}
		}
		rows.Close()
	}
	options["models"] = modelList

	agents := make([]option, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT id::text, name, workspace_name FROM console_ro.agents ORDER BY workspace_name, name`); err == nil {
		for rows.Next() {
			var o option
			if rows.Scan(&o.ID, &o.Name, &o.WorkspaceName) == nil {
				agents = append(agents, o)
			}
		}
		rows.Close()
	}
	options["agents"] = agents

	writeJSON(w, http.StatusOK, map[string]any{
		"days":         f.Days,
		"totals":       totalsFromModels(models),
		"series":       series,
		"by_model":     models,
		"by_workspace": byWorkspace,
		"by_provider":  byProvider,
		"by_agent":     byAgent,
		"options":      options,
	})
}

func (s *Server) handleClientUsage(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	days := parseDays(r)

	dailyMap := map[string][3]int{}
	if rows, err := s.roDB.Query(ctx, `
SELECT activity_date::text,
 count(DISTINCT user_id)::int,
 count(DISTINCT user_id) FILTER (WHERE client_type = 'web')::int,
 count(DISTINCT user_id) FILTER (WHERE client_type = 'desktop')::int
FROM console_ro.client_usage_daily
WHERE activity_date >= current_date - ($1::int - 1)
GROUP BY 1`, days); err == nil {
		for rows.Next() {
			var d string
			var total, web, desktop int
			if rows.Scan(&d, &total, &web, &desktop) == nil {
				dailyMap[d] = [3]int{total, web, desktop}
			}
		}
		rows.Close()
	}
	daily := make([]map[string]any, 0, days)
	for _, d := range dateRangeUTC(days) {
		v := dailyMap[d]
		daily = append(daily, map[string]any{
			"date": d, "total": v[0], "web": v[1], "desktop": v[2],
		})
	}

	byOS := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT os, count(DISTINCT user_id)::int, count(*)::int
FROM console_ro.client_usage_daily
WHERE activity_date >= current_date - ($1::int - 1)
GROUP BY 1 ORDER BY 2 DESC`, days); err == nil {
		for rows.Next() {
			var name string
			var users, records int
			if rows.Scan(&name, &users, &records) == nil {
				byOS = append(byOS, map[string]any{"os": name, "users": users, "records": records})
			}
		}
		rows.Close()
	}

	byVersion := make([]map[string]any, 0)
	if rows, err := s.roDB.Query(ctx, `
SELECT client_version, count(DISTINCT user_id)::int, count(*)::int
FROM console_ro.client_usage_daily
WHERE activity_date >= current_date - ($1::int - 1)
GROUP BY 1 ORDER BY 2 DESC, 1 DESC LIMIT 15`, days); err == nil {
		for rows.Next() {
			var name string
			var users, records int
			if rows.Scan(&name, &users, &records) == nil {
				byVersion = append(byVersion, map[string]any{"version": name, "users": users, "records": records})
			}
		}
		rows.Close()
	}

	var activeUsers, webUsers, desktopUsers, installDays int
	_ = s.roDB.QueryRow(ctx, `
SELECT count(DISTINCT user_id)::int,
 count(DISTINCT user_id) FILTER (WHERE client_type = 'web')::int,
 count(DISTINCT user_id) FILTER (WHERE client_type = 'desktop')::int,
 count(DISTINCT activity_date)::int
FROM console_ro.client_usage_daily
WHERE activity_date >= current_date - ($1::int - 1)`, days).Scan(&activeUsers, &webUsers, &desktopUsers, &installDays)

	writeJSON(w, http.StatusOK, map[string]any{
		"days":       days,
		"daily":      daily,
		"by_os":      byOS,
		"by_version": byVersion,
		"summary": map[string]any{
			"active_users":  activeUsers,
			"web_users":     webUsers,
			"desktop_users": desktopUsers,
			"active_days":   installDays,
		},
	})
}
