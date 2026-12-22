package main

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
)

// handleDeleteAgent permanently deletes an archived user agent. Active agents
// and system agents are rejected. The operation requires a writable database
// connection (WRITE_DATABASE_URL) because the readonly console role cannot
// modify Multica data.
func (s *Server) handleDeleteAgent(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的 Agent ID")
		return
	}
	if s.writeDB == nil {
		writeError(w, http.StatusServiceUnavailable, "未配置可写数据库连接，无法删除 Agent")
		return
	}
	ctx := r.Context()
	var name, workspaceID, kind string
	var archivedAt *time.Time
	err := s.writeDB.QueryRow(ctx, `
SELECT name, workspace_id::text, kind, archived_at
FROM agent WHERE id = $1::uuid`, id).Scan(&name, &workspaceID, &kind, &archivedAt)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "Agent 不存在")
			return
		}
		slog.Error("load agent for delete", "id", id, "error", err)
		writeError(w, http.StatusInternalServerError, "删除 Agent 失败")
		return
	}
	if kind != "user" {
		writeError(w, http.StatusBadRequest, "只能删除用户 Agent")
		return
	}
	if archivedAt == nil {
		writeError(w, http.StatusBadRequest, "只能删除已归档的 Agent")
		return
	}

	tag, err := s.writeDB.Exec(ctx, `
DELETE FROM agent WHERE id = $1::uuid AND archived_at IS NOT NULL AND kind = 'user'`, id)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23503" {
			writeError(w, http.StatusConflict, "该 Agent 仍被其他数据引用（例如作为 Squad 负责人），无法删除")
			return
		}
		slog.Error("delete agent", "id", id, "error", err)
		writeError(w, http.StatusInternalServerError, "删除 Agent 失败")
		return
	}
	if tag.RowsAffected() == 0 {
		writeError(w, http.StatusNotFound, "Agent 不存在或状态已变化")
		return
	}
	s.audit(r, currentUser(r), "agent_delete", map[string]any{
		"agent_id": id, "agent_name": name, "workspace_id": workspaceID,
	})
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "id": id})
}
