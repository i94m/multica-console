package main

import (
	"context"
	"embed"
	"encoding/json"
	"errors"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path"
	"strings"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed webdist
var webFS embed.FS

type Server struct {
	appDB        *pgxpool.Pool
	roDB         *pgxpool.Pool
	writeDB      *pgxpool.Pool
	cookieSecure bool
	cookiePath   string
	version      string
	loginLimiter *rateLimiter
}

func main() {
	slog.SetDefault(slog.New(slog.NewTextHandler(os.Stdout, &slog.HandlerOptions{Level: slog.LevelInfo})))

	ctx := context.Background()
	appURL := mustEnv("DATABASE_URL")
	roURL := mustEnv("READONLY_DATABASE_URL")

	appDB, err := pgxpool.New(ctx, appURL)
	if err != nil {
		slog.Error("connect app db", "error", err)
		os.Exit(1)
	}
	defer appDB.Close()
	roDB, err := pgxpool.New(ctx, roURL)
	if err != nil {
		slog.Error("connect readonly db", "error", err)
		os.Exit(1)
	}
	defer roDB.Close()

	// Optional writable connection to the Multica database, used for
	// destructive operations such as deleting archived agents. When unset,
	// those operations are disabled and return 503.
	var writeDB *pgxpool.Pool
	if writeURL := strings.TrimSpace(os.Getenv("WRITE_DATABASE_URL")); writeURL != "" {
		writeDB, err = pgxpool.New(ctx, writeURL)
		if err != nil {
			slog.Error("connect write db", "error", err)
			os.Exit(1)
		}
		defer writeDB.Close()
	} else {
		slog.Warn("WRITE_DATABASE_URL not set; write operations (agent delete) are disabled")
	}

	appDBConfig, _ := pgxpool.ParseConfig(appURL)
	appDBConfig.MaxConns = 5
	roDBConfig, _ := pgxpool.ParseConfig(roURL)
	roDBConfig.MaxConns = 8
	if err := appDB.Ping(ctx); err != nil {
		slog.Error("ping app db", "error", err)
		os.Exit(1)
	}
	if err := roDB.Ping(ctx); err != nil {
		slog.Error("ping readonly db", "error", err)
		os.Exit(1)
	}
	if writeDB != nil {
		if err := writeDB.Ping(ctx); err != nil {
			slog.Error("ping write db", "error", err)
			os.Exit(1)
		}
	}

	if err := migrate(ctx, appDB); err != nil {
		slog.Error("migrate", "error", err)
		os.Exit(1)
	}
	if err := bootstrapAdmin(ctx, appDB); err != nil {
		slog.Error("bootstrap admin", "error", err)
		os.Exit(1)
	}

	s := &Server{
		appDB:        appDB,
		roDB:         roDB,
		writeDB:      writeDB,
		cookieSecure: os.Getenv("COOKIE_SECURE") != "false",
		cookiePath:   envOr("COOKIE_PATH", "/"),
		version:      envOr("MULTICA_VERSION", "v0.17.0"),
		loginLimiter: newRateLimiter(20, 10*time.Minute),
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", s.handleHealth)
	mux.HandleFunc("POST /api/auth/login", s.handleLogin)
	mux.HandleFunc("POST /api/auth/logout", s.auth(s.handleLogout))
	mux.HandleFunc("GET /api/auth/me", s.auth(s.handleMe))
	mux.HandleFunc("POST /api/auth/change-password", s.auth(s.handleChangePassword))
	mux.HandleFunc("GET /api/overview", s.withPerm("overview", s.handleOverview))
	mux.HandleFunc("GET /api/usage", s.withPerm("usage", s.handleUsage))
	mux.HandleFunc("GET /api/usage/clients", s.withPerm("usage", s.handleClientUsage))
	mux.HandleFunc("GET /api/rankings", s.withPerm("rankings", s.handleRankings))
	mux.HandleFunc("GET /api/workspaces", s.withPerm("workspaces", s.handleWorkspaces))
	mux.HandleFunc("GET /api/workspaces/{id}", s.withPerm("workspaces", s.handleWorkspaceDetail))
	mux.HandleFunc("GET /api/users", s.withPerm("users", s.handleUsers))
	mux.HandleFunc("GET /api/users/{id}", s.withPerm("users", s.handleUserDetail))
	mux.HandleFunc("GET /api/agents", s.withPerm("agents", s.handleAgents))
	mux.HandleFunc("GET /api/agents/{id}", s.withPerm("agents", s.handleAgentDetail))
	mux.HandleFunc("DELETE /api/agents/{id}", s.withPerms("agents", permAgentDelete)(s.handleDeleteAgent))
	mux.HandleFunc("GET /api/skills", s.withPerm("skills", s.handleSkills))
	mux.HandleFunc("GET /api/skills/{id}", s.withPerm("skills", s.handleSkillDetail))
	mux.HandleFunc("GET /api/runtimes", s.withPerm("runtimes", s.handleRuntimes))
	mux.HandleFunc("GET /api/system", s.withPerm("runtimes", s.handleSystem))
	mux.HandleFunc("GET /api/accounts", s.superAdminOnly(s.handleListAccounts))
	mux.HandleFunc("POST /api/accounts", s.superAdminOnly(s.handleCreateAccount))
	mux.HandleFunc("PUT /api/accounts/{id}", s.superAdminOnly(s.handleUpdateAccount))
	mux.HandleFunc("POST /api/accounts/{id}/password", s.superAdminOnly(s.handleResetAccountPassword))
	mux.HandleFunc("DELETE /api/accounts/{id}", s.superAdminOnly(s.handleDeleteAccount))
	mux.Handle("GET /", s.staticHandler())

	handler := securityHeaders(withLogging(stripConsolePrefix(mux)))
	port := envOr("PORT", "8092")
	srv := &http.Server{
		Addr:              net.JoinHostPort(os.Getenv("HOST"), port),
		Handler:           handler,
		ReadHeaderTimeout: 10 * time.Second,
	}

	go func() {
		slog.Info("multica-console listening", "port", port, "cookie_secure", s.cookieSecure)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			slog.Error("server error", "error", err)
			os.Exit(1)
		}
	}()

	stop := make(chan os.Signal, 1)
	signal.Notify(stop, syscall.SIGINT, syscall.SIGTERM)
	<-stop
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}

func envOr(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func mustEnv(key string) string {
	v := strings.TrimSpace(os.Getenv(key))
	if v == "" {
		slog.Error("missing required env", "key", key)
		os.Exit(1)
	}
	return v
}

func (s *Server) staticHandler() http.Handler {
	sub, err := fs.Sub(webFS, "webdist")
	if err != nil {
		panic(err)
	}
	fileServer := http.FileServer(http.FS(sub))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasPrefix(r.URL.Path, "/api/") {
			writeError(w, http.StatusNotFound, "not found")
			return
		}
		clean := path.Clean(r.URL.Path)
		if clean == "/" || clean == "." {
			serveIndex(w, sub)
			return
		}
		if f, err := sub.Open(strings.TrimPrefix(clean, "/")); err == nil {
			_ = f.Close()
			// Hashed assets can be cached aggressively.
			if strings.HasPrefix(clean, "/assets/") {
				w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
			}
			fileServer.ServeHTTP(w, r)
			return
		}
		serveIndex(w, sub)
	})
}

func serveIndex(w http.ResponseWriter, sub fs.FS) {
	data, err := fs.ReadFile(sub, "index.html")
	if err != nil {
		http.Error(w, "frontend not built", http.StatusInternalServerError)
		return
	}
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache")
	_, _ = w.Write(data)
}

// stripConsolePrefix lets the console be opened directly at /console/ (matching
// the frontend base path) without nginx stripping the prefix. This keeps local
// access on http://127.0.0.1:8092/console/ consistent with production.
func stripConsolePrefix(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/console" {
			target := "/console/"
			if r.URL.RawQuery != "" {
				target += "?" + r.URL.RawQuery
			}
			http.Redirect(w, r, target, http.StatusMovedPermanently)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/console/") {
			r2 := r.Clone(r.Context())
			r2.URL.Path = strings.TrimPrefix(r.URL.Path, "/console")
			if r2.URL.RawPath != "" {
				r2.URL.RawPath = strings.TrimPrefix(r.URL.RawPath, "/console")
			}
			next.ServeHTTP(w, r2)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "strict-origin-when-cross-origin")
		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		next.ServeHTTP(w, r)
	})
}

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}

func withLogging(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()
		sw := &statusWriter{ResponseWriter: w, status: 200}
		next.ServeHTTP(sw, r)
		if strings.HasPrefix(r.URL.Path, "/api/") {
			slog.Info("request", "method", r.Method, "path", r.URL.Path, "status", sw.status, "duration_ms", time.Since(start).Milliseconds())
		}
	})
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
