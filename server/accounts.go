package main

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"net/http"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"golang.org/x/crypto/bcrypt"
)

type accountRow struct {
	ID                   string     `json:"id"`
	Username             string     `json:"username"`
	Role                 string     `json:"role"`
	Permissions          []string   `json:"permissions"`
	EffectivePermissions []string   `json:"effective_permissions"`
	CreatedAt            time.Time  `json:"created_at"`
	UpdatedAt            time.Time  `json:"updated_at"`
	LastLoginAt          *time.Time `json:"last_login_at"`
}

const accountSelect = `
SELECT id::text, username, role, COALESCE(permissions, '{}'::text[]),
       created_at, updated_at, last_login_at
FROM admin_user`

func scanAccount(row interface{ Scan(...any) error }) (accountRow, error) {
	var a accountRow
	var stored []string
	if err := row.Scan(&a.ID, &a.Username, &a.Role, &stored, &a.CreatedAt, &a.UpdatedAt, &a.LastLoginAt); err != nil {
		return a, err
	}
	if a.Role == roleSuperAdmin {
		a.Permissions = []string{}
	} else {
		a.Permissions, _ = normalizeStoredPermissions(a.Role, stored)
	}
	a.EffectivePermissions = effectivePermissions(a.Role, stored)
	return a, nil
}

func (s *Server) handleListAccounts(w http.ResponseWriter, r *http.Request) {
	rows, err := s.appDB.Query(r.Context(), accountSelect+` ORDER BY created_at ASC, username ASC`)
	if err != nil {
		slog.Error("list accounts", "error", err)
		writeError(w, http.StatusInternalServerError, "加载账号失败")
		return
	}
	defer rows.Close()
	items := make([]accountRow, 0)
	for rows.Next() {
		a, err := scanAccount(rows)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "读取账号失败")
			return
		}
		items = append(items, a)
	}
	if err := rows.Err(); err != nil {
		writeError(w, http.StatusInternalServerError, "读取账号失败")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"items":                 items,
		"available_permissions": assignablePermissions(),
	})
}

func validateUsername(raw string) (string, string) {
	username := strings.TrimSpace(raw)
	if username == "" {
		return "", "请输入用户名"
	}
	if utf8.RuneCountInString(username) > 64 {
		return "", "用户名不能超过 64 个字符"
	}
	if strings.ContainsAny(username, " \t\r\n") {
		return "", "用户名不能包含空白字符"
	}
	return username, ""
}

func validateRole(raw string) (string, string) {
	role := strings.TrimSpace(raw)
	if role != roleSuperAdmin && role != roleUser {
		return "", "无效的角色"
	}
	return role, ""
}

func (s *Server) handleCreateAccount(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Username    string   `json:"username"`
		Password    string   `json:"password"`
		Role        string   `json:"role"`
		Permissions []string `json:"permissions"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "请求格式错误")
		return
	}
	username, msg := validateUsername(req.Username)
	if msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	if len(req.Password) < 8 {
		writeError(w, http.StatusBadRequest, "密码至少 8 位")
		return
	}
	role, msg := validateRole(req.Role)
	if msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	perms, invalid := normalizeStoredPermissions(role, req.Permissions)
	if invalid != "" {
		writeError(w, http.StatusBadRequest, "无效的权限: "+invalid)
		return
	}

	ctx := r.Context()
	var exists bool
	if err := s.appDB.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM admin_user WHERE username = $1)`, username).Scan(&exists); err != nil {
		writeError(w, http.StatusInternalServerError, "创建账号失败")
		return
	}
	if exists {
		writeError(w, http.StatusConflict, "账号已存在")
		return
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "创建账号失败")
		return
	}
	var id string
	err = s.appDB.QueryRow(ctx, `
INSERT INTO admin_user (username, password_hash, role, permissions)
VALUES ($1, $2, $3, $4::text[])
RETURNING id::text`, username, string(hash), role, perms).Scan(&id)
	if err != nil {
		if strings.Contains(err.Error(), "duplicate key") {
			writeError(w, http.StatusConflict, "账号已存在")
			return
		}
		slog.Error("create account", "error", err)
		writeError(w, http.StatusInternalServerError, "创建账号失败")
		return
	}

	created, err := scanAccount(s.appDB.QueryRow(ctx, accountSelect+` WHERE id = $1::uuid`, id))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取账号失败")
		return
	}
	s.audit(r, currentUser(r), "account_create", map[string]any{"username": username, "role": role, "permissions": perms})
	writeJSON(w, http.StatusOK, created)
}

func (s *Server) countSuperAdmins(ctx context.Context) (int, error) {
	var n int
	err := s.appDB.QueryRow(ctx, `SELECT count(*) FROM admin_user WHERE role = $1`, roleSuperAdmin).Scan(&n)
	return n, err
}

func (s *Server) handleUpdateAccount(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的账号 ID")
		return
	}
	var req struct {
		Role        string   `json:"role"`
		Permissions []string `json:"permissions"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "请求格式错误")
		return
	}
	role, msg := validateRole(req.Role)
	if msg != "" {
		writeError(w, http.StatusBadRequest, msg)
		return
	}
	perms, invalid := normalizeStoredPermissions(role, req.Permissions)
	if invalid != "" {
		writeError(w, http.StatusBadRequest, "无效的权限: "+invalid)
		return
	}

	ctx := r.Context()
	var targetRole, targetUsername string
	if err := s.appDB.QueryRow(ctx, `SELECT role, username FROM admin_user WHERE id = $1::uuid`, id).Scan(&targetRole, &targetUsername); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "账号不存在")
			return
		}
		writeError(w, http.StatusInternalServerError, "更新账号失败")
		return
	}
	me := currentUser(r)
	if strings.EqualFold(id, me.ID) && role != roleSuperAdmin {
		writeError(w, http.StatusBadRequest, "不能修改当前登录账号的角色")
		return
	}
	if targetRole == roleSuperAdmin && role != roleSuperAdmin {
		n, err := s.countSuperAdmins(ctx)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "更新账号失败")
			return
		}
		if n <= 1 {
			writeError(w, http.StatusBadRequest, "至少保留一个超级管理员")
			return
		}
	}

	if _, err := s.appDB.Exec(ctx, `
UPDATE admin_user SET role = $1, permissions = $2::text[], updated_at = now()
WHERE id = $3::uuid`, role, perms, id); err != nil {
		slog.Error("update account", "error", err)
		writeError(w, http.StatusInternalServerError, "更新账号失败")
		return
	}
	updated, err := scanAccount(s.appDB.QueryRow(ctx, accountSelect+` WHERE id = $1::uuid`, id))
	if err != nil {
		writeError(w, http.StatusInternalServerError, "读取账号失败")
		return
	}
	s.audit(r, me, "account_update", map[string]any{"username": targetUsername, "role": role, "permissions": perms})
	writeJSON(w, http.StatusOK, updated)
}

func (s *Server) handleResetAccountPassword(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的账号 ID")
		return
	}
	var req struct {
		Password string `json:"password"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "请求格式错误")
		return
	}
	if len(req.Password) < 8 {
		writeError(w, http.StatusBadRequest, "密码至少 8 位")
		return
	}
	ctx := r.Context()
	var username string
	if err := s.appDB.QueryRow(ctx, `SELECT username FROM admin_user WHERE id = $1::uuid`, id).Scan(&username); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "账号不存在")
			return
		}
		writeError(w, http.StatusInternalServerError, "重置密码失败")
		return
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "重置密码失败")
		return
	}
	if _, err := s.appDB.Exec(ctx, `UPDATE admin_user SET password_hash = $1, updated_at = now() WHERE id = $2::uuid`, string(hash), id); err != nil {
		writeError(w, http.StatusInternalServerError, "重置密码失败")
		return
	}
	_, _ = s.appDB.Exec(ctx, `DELETE FROM session WHERE user_id = $1::uuid`, id)
	s.audit(r, currentUser(r), "account_reset_password", map[string]any{"username": username})
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) handleDeleteAccount(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if !uuidRe.MatchString(id) {
		writeError(w, http.StatusBadRequest, "无效的账号 ID")
		return
	}
	ctx := r.Context()
	var targetRole, targetUsername string
	if err := s.appDB.QueryRow(ctx, `SELECT role, username FROM admin_user WHERE id = $1::uuid`, id).Scan(&targetRole, &targetUsername); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			writeError(w, http.StatusNotFound, "账号不存在")
			return
		}
		writeError(w, http.StatusInternalServerError, "删除账号失败")
		return
	}
	me := currentUser(r)
	if strings.EqualFold(id, me.ID) {
		writeError(w, http.StatusBadRequest, "不能删除当前登录账号")
		return
	}
	if targetRole == roleSuperAdmin {
		n, err := s.countSuperAdmins(ctx)
		if err != nil {
			writeError(w, http.StatusInternalServerError, "删除账号失败")
			return
		}
		if n <= 1 {
			writeError(w, http.StatusBadRequest, "至少保留一个超级管理员")
			return
		}
	}
	if _, err := s.appDB.Exec(ctx, `DELETE FROM admin_user WHERE id = $1::uuid`, id); err != nil {
		slog.Error("delete account", "error", err)
		writeError(w, http.StatusInternalServerError, "删除账号失败")
		return
	}
	s.audit(r, me, "account_delete", map[string]any{"username": targetUsername})
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}
