package main

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
	"golang.org/x/crypto/bcrypt"
)

const sessionCookieName = "mc_session"
const sessionTTL = 7 * 24 * time.Hour

const (
	roleSuperAdmin  = "super_admin"
	roleUser        = "user"
	permAccounts    = "accounts"
	permAgentDelete = "agent_delete"
)

type pagePermission struct {
	Key   string `json:"key"`
	Label string `json:"label"`
}

// pagePermissions lists every page that can be granted to a normal account.
// Account management ("accounts") is reserved for super admins.
var pagePermissions = []pagePermission{
	{Key: "overview", Label: "概览"},
	{Key: "rankings", Label: "排行榜"},
	{Key: "usage", Label: "用量"},
	{Key: "workspaces", Label: "工作区"},
	{Key: "users", Label: "用户"},
	{Key: "agents", Label: "Agent"},
	{Key: "skills", Label: "Skill"},
	{Key: "runtimes", Label: "运行时"},
}

// actionPermissions lists operation-level permissions that can be granted on
// top of page access.
var actionPermissions = []pagePermission{
	{Key: permAgentDelete, Label: "删除已归档 Agent"},
}

// assignablePermissions returns all permissions that can be granted to a normal
// account (pages + actions).
func assignablePermissions() []pagePermission {
	out := make([]pagePermission, 0, len(pagePermissions)+len(actionPermissions))
	out = append(out, pagePermissions...)
	out = append(out, actionPermissions...)
	return out
}

func validPermission(key string) bool {
	for _, p := range pagePermissions {
		if p.Key == key {
			return true
		}
	}
	for _, p := range actionPermissions {
		if p.Key == key {
			return true
		}
	}
	return false
}

// normalizeStoredPermissions keeps only valid assignable permission keys (never
// "accounts"), deduplicated. Super admins implicitly have every permission, so
// their stored permission list is always empty.
func normalizeStoredPermissions(role string, perms []string) ([]string, string) {
	if role == roleSuperAdmin {
		return []string{}, ""
	}
	out := make([]string, 0, len(perms))
	seen := map[string]bool{}
	for _, p := range perms {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		if !validPermission(p) {
			return nil, p
		}
		if !seen[p] {
			seen[p] = true
			out = append(out, p)
		}
	}
	return out, ""
}

func effectivePermissions(role string, stored []string) []string {
	if role == roleSuperAdmin {
		assignable := assignablePermissions()
		out := make([]string, 0, len(assignable)+1)
		for _, p := range assignable {
			out = append(out, p.Key)
		}
		return append(out, permAccounts)
	}
	normalized, _ := normalizeStoredPermissions(role, stored)
	return normalized
}

type adminUser struct {
	ID          string   `json:"id"`
	Username    string   `json:"username"`
	Role        string   `json:"role"`
	Permissions []string `json:"permissions"`
}

func (u adminUser) IsSuperAdmin() bool {
	return u.Role == roleSuperAdmin
}

func (u adminUser) HasPermission(perm string) bool {
	for _, p := range u.Permissions {
		if p == perm {
			return true
		}
	}
	return false
}

type ctxKey int

const userCtxKey ctxKey = 1

func migrate(ctx context.Context, db *pgxpool.Pool) error {
	_, err := db.Exec(ctx, `
CREATE TABLE IF NOT EXISTS admin_user (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    username text UNIQUE NOT NULL,
    password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'admin',
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    last_login_at timestamptz
);
CREATE TABLE IF NOT EXISTS session (
    id text PRIMARY KEY,
    user_id uuid NOT NULL REFERENCES admin_user(id) ON DELETE CASCADE,
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS audit_log (
    id bigserial PRIMARY KEY,
    user_id uuid,
    username text,
    action text NOT NULL,
    detail jsonb NOT NULL DEFAULT '{}'::jsonb,
    ip text,
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS session_expires_idx ON session(expires_at);
ALTER TABLE admin_user ADD COLUMN IF NOT EXISTS permissions text[] NOT NULL DEFAULT '{}';
UPDATE admin_user SET role = 'super_admin' WHERE role NOT IN ('super_admin', 'user');
`)
	return err
}

func bootstrapAdmin(ctx context.Context, db *pgxpool.Pool) error {
	var count int
	if err := db.QueryRow(ctx, `SELECT count(*) FROM admin_user`).Scan(&count); err != nil {
		return err
	}
	if count > 0 {
		return nil
	}
	username := envOr("INITIAL_ADMIN_USER", "admin")
	password := strings.TrimSpace(os.Getenv("INITIAL_ADMIN_PASSWORD"))
	if password == "" {
		return errMissingAdminPassword
	}
	if len(password) < 8 {
		return errWeakPassword
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return err
	}
	_, err = db.Exec(ctx, `INSERT INTO admin_user (username, password_hash, role) VALUES ($1, $2, $3)`, username, string(hash), roleSuperAdmin)
	if err == nil {
		slog.Info("bootstrap admin created", "username", username)
	}
	return err
}

var (
	errMissingAdminPassword = &simpleError{"INITIAL_ADMIN_PASSWORD is required when no admin exists"}
	errWeakPassword         = &simpleError{"password must be at least 8 characters"}
)

type simpleError struct{ msg string }

func (e *simpleError) Error() string { return e.msg }

func (s *Server) auth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		cookie, err := r.Cookie(sessionCookieName)
		if err != nil || cookie.Value == "" {
			writeError(w, http.StatusUnauthorized, "未登录")
			return
		}
		sum := sha256.Sum256([]byte(cookie.Value))
		sessionID := hex.EncodeToString(sum[:])
		var u adminUser
		var storedPerms []string
		err = s.appDB.QueryRow(r.Context(), `
SELECT u.id::text, u.username, u.role, COALESCE(u.permissions, '{}'::text[])
FROM session s JOIN admin_user u ON u.id = s.user_id
WHERE s.id = $1 AND s.expires_at > now()`, sessionID).Scan(&u.ID, &u.Username, &u.Role, &storedPerms)
		if err != nil {
			if err != pgx.ErrNoRows {
				slog.Error("session lookup", "error", err)
			}
			writeError(w, http.StatusUnauthorized, "登录已过期")
			return
		}
		u.Permissions = effectivePermissions(u.Role, storedPerms)
		ctx := context.WithValue(r.Context(), userCtxKey, u)
		next(w, r.WithContext(ctx))
	}
}

// withPerm requires an authenticated user that has been granted `perm`.
func (s *Server) withPerm(perm string, next http.HandlerFunc) http.HandlerFunc {
	return s.withPerms(perm)(next)
}

// withPerms requires an authenticated user that has been granted every
// permission in `perms`.
func (s *Server) withPerms(perms ...string) func(http.HandlerFunc) http.HandlerFunc {
	return func(next http.HandlerFunc) http.HandlerFunc {
		return s.auth(func(w http.ResponseWriter, r *http.Request) {
			u := currentUser(r)
			for _, perm := range perms {
				if !u.HasPermission(perm) {
					writeError(w, http.StatusForbidden, "无权执行此操作")
					return
				}
			}
			next(w, r)
		})
	}
}

// superAdminOnly requires an authenticated super admin.
func (s *Server) superAdminOnly(next http.HandlerFunc) http.HandlerFunc {
	return s.auth(func(w http.ResponseWriter, r *http.Request) {
		if !currentUser(r).IsSuperAdmin() {
			writeError(w, http.StatusForbidden, "仅超级管理员可执行此操作")
			return
		}
		next(w, r)
	})
}

func currentUser(r *http.Request) adminUser {
	u, _ := r.Context().Value(userCtxKey).(adminUser)
	return u
}

func (s *Server) handleHealth(w http.ResponseWriter, r *http.Request) {
	if err := s.appDB.Ping(r.Context()); err != nil {
		writeError(w, http.StatusServiceUnavailable, "database unavailable")
		return
	}
	if err := s.roDB.Ping(r.Context()); err != nil {
		writeError(w, http.StatusServiceUnavailable, "readonly database unavailable")
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"status": "ok", "time": time.Now().UTC()})
}

func (s *Server) handleMe(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, currentUser(r))
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	ip := clientIP(r)
	if !s.loginLimiter.Allow(ip) {
		writeError(w, http.StatusTooManyRequests, "登录尝试过于频繁，请稍后再试")
		return
	}
	var req struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "请求格式错误")
		return
	}
	req.Username = strings.TrimSpace(req.Username)
	var user adminUser
	var hash string
	var storedPerms []string
	err := s.appDB.QueryRow(r.Context(), `
SELECT id::text, username, role, COALESCE(permissions, '{}'::text[]), password_hash FROM admin_user WHERE username = $1`, req.Username).Scan(&user.ID, &user.Username, &user.Role, &storedPerms, &hash)
	if err != nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) != nil {
		s.audit(r, adminUser{Username: req.Username}, "login_failed", map[string]any{"username": req.Username})
		writeError(w, http.StatusUnauthorized, "用户名或密码错误")
		return
	}
	user.Permissions = effectivePermissions(user.Role, storedPerms)

	token, err := randomToken(32)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "生成会话失败")
		return
	}
	sum := sha256.Sum256([]byte(token))
	sessionID := hex.EncodeToString(sum[:])
	expires := time.Now().Add(sessionTTL)
	if _, err := s.appDB.Exec(r.Context(), `INSERT INTO session (id, user_id, expires_at) VALUES ($1, $2, $3)`, sessionID, user.ID, expires); err != nil {
		slog.Error("create session", "error", err)
		writeError(w, http.StatusInternalServerError, "登录失败")
		return
	}
	_, _ = s.appDB.Exec(r.Context(), `UPDATE admin_user SET last_login_at = now() WHERE id = $1`, user.ID)
	// Opportunistic cleanup of expired sessions.
	_, _ = s.appDB.Exec(r.Context(), `DELETE FROM session WHERE expires_at < now()`)

	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName,
		Value:    token,
		Path:     s.cookiePath,
		HttpOnly: true,
		Secure:   s.cookieSecure,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   int(sessionTTL.Seconds()),
	})
	s.audit(r, user, "login", nil)
	writeJSON(w, http.StatusOK, user)
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if cookie, err := r.Cookie(sessionCookieName); err == nil && cookie.Value != "" {
		sum := sha256.Sum256([]byte(cookie.Value))
		_, _ = s.appDB.Exec(r.Context(), `DELETE FROM session WHERE id = $1`, hex.EncodeToString(sum[:]))
	}
	http.SetCookie(w, &http.Cookie{
		Name: sessionCookieName, Value: "", Path: s.cookiePath, HttpOnly: true,
		Secure: s.cookieSecure, SameSite: http.SameSiteLaxMode, MaxAge: -1,
	})
	s.audit(r, currentUser(r), "logout", nil)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleChangePassword(w http.ResponseWriter, r *http.Request) {
	var req struct {
		CurrentPassword string `json:"current_password"`
		NewPassword     string `json:"new_password"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 1<<16)).Decode(&req); err != nil {
		writeError(w, http.StatusBadRequest, "请求格式错误")
		return
	}
	if len(req.NewPassword) < 8 {
		writeError(w, http.StatusBadRequest, "新密码至少 8 位")
		return
	}
	u := currentUser(r)
	var hash string
	if err := s.appDB.QueryRow(r.Context(), `SELECT password_hash FROM admin_user WHERE id = $1`, u.ID).Scan(&hash); err != nil {
		writeError(w, http.StatusInternalServerError, "读取账号失败")
		return
	}
	if bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.CurrentPassword)) != nil {
		writeError(w, http.StatusBadRequest, "当前密码不正确")
		return
	}
	newHash, err := bcrypt.GenerateFromPassword([]byte(req.NewPassword), bcrypt.DefaultCost)
	if err != nil {
		writeError(w, http.StatusInternalServerError, "修改密码失败")
		return
	}
	if _, err := s.appDB.Exec(r.Context(), `UPDATE admin_user SET password_hash = $1, updated_at = now() WHERE id = $2`, string(newHash), u.ID); err != nil {
		writeError(w, http.StatusInternalServerError, "修改密码失败")
		return
	}
	// Revoke all other sessions, keep the current one.
	if cookie, err := r.Cookie(sessionCookieName); err == nil && cookie.Value != "" {
		sum := sha256.Sum256([]byte(cookie.Value))
		_, _ = s.appDB.Exec(r.Context(), `DELETE FROM session WHERE user_id = $1 AND id <> $2`, u.ID, hex.EncodeToString(sum[:]))
	}
	s.audit(r, u, "change_password", nil)
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (s *Server) audit(r *http.Request, u adminUser, action string, detail map[string]any) {
	if detail == nil {
		detail = map[string]any{}
	}
	detailJSON, _ := json.Marshal(detail)
	_, err := s.appDB.Exec(r.Context(), `
INSERT INTO audit_log (user_id, username, action, detail, ip)
VALUES (NULLIF($1,'')::uuid, $2, $3, $4::jsonb, $5)`,
		u.ID, u.Username, action, string(detailJSON), clientIP(r))
	if err != nil {
		slog.Warn("audit log failed", "error", err)
	}
}

func randomToken(n int) (string, error) {
	b := make([]byte, n)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return base64.RawURLEncoding.EncodeToString(b), nil
}

func clientIP(r *http.Request) string {
	if ip := strings.TrimSpace(r.Header.Get("X-Real-IP")); ip != "" {
		return ip
	}
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.Split(xff, ",")
		return strings.TrimSpace(parts[0])
	}
	host := r.RemoteAddr
	if idx := strings.LastIndex(host, ":"); idx > 0 {
		host = host[:idx]
	}
	return host
}

type rateLimiter struct {
	mu       sync.Mutex
	max      int
	window   time.Duration
	attempts map[string][]time.Time
}

func newRateLimiter(max int, window time.Duration) *rateLimiter {
	return &rateLimiter{max: max, window: window, attempts: map[string][]time.Time{}}
}

func (l *rateLimiter) Allow(key string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	cutoff := now.Add(-l.window)
	list := l.attempts[key]
	kept := list[:0]
	for _, t := range list {
		if t.After(cutoff) {
			kept = append(kept, t)
		}
	}
	if len(kept) >= l.max {
		l.attempts[key] = kept
		return false
	}
	l.attempts[key] = append(kept, now)
	if len(l.attempts) > 5000 {
		for k, v := range l.attempts {
			if len(v) == 0 || v[len(v)-1].Before(cutoff) {
				delete(l.attempts, k)
			}
		}
	}
	return true
}
