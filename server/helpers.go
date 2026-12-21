package main

import (
	"context"
	"fmt"
	"net/http"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"time"

	"github.com/i94m/multica-console/pricing"
	"github.com/jackc/pgx/v5/pgxpool"
)

const ticksPerUSD = 10_000_000_000.0

var uuidRe = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)

func parseDays(r *http.Request) int {
	return parseDaysDefault(r, 30)
}

// parseDaysDefault parses the ?days= window, falling back to `fallback` when
// the parameter is absent or invalid. Clamped to 1..365.
func parseDaysDefault(r *http.Request, fallback int) int {
	raw := r.URL.Query().Get("days")
	if raw == "" {
		return fallback
	}
	n, err := strconv.Atoi(raw)
	if err != nil || n < 1 {
		return fallback
	}
	if n > 365 {
		return 365
	}
	return n
}

// parseRankingRange normalizes the leaderboard range selector. Supported
// values: 7d/7 (default), 30d/30 (近 1 个月), all/0 (全部). "全部" is executed
// as a 100-year lookback so every existing query keeps its interval shape.
func parseRankingRange(r *http.Request) (days int, rangeKey string) {
	raw := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("days")))
	switch raw {
	case "", "7", "7d":
		return 7, "7d"
	case "30", "30d":
		return 30, "30d"
	case "all", "0":
		return 36500, "all"
	}
	n, err := strconv.Atoi(raw)
	if err != nil || n < 1 {
		return 7, "7d"
	}
	if n > 36500 {
		n = 36500
	}
	return n, "custom"
}

func queryParam(r *http.Request, key string) string {
	return strings.TrimSpace(r.URL.Query().Get(key))
}

func uuidParamOrEmpty(r *http.Request, key string) string {
	v := queryParam(r, key)
	if v == "" {
		return ""
	}
	if !uuidRe.MatchString(v) {
		return ""
	}
	return v
}

func dateRangeUTC(days int) []string {
	now := time.Now().UTC()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.UTC)
	out := make([]string, 0, days)
	for i := days - 1; i >= 0; i-- {
		out = append(out, today.AddDate(0, 0, -i).Format("2006-01-02"))
	}
	return out
}

type usageFilter struct {
	Days        int
	WorkspaceID string
	AgentID     string
	Provider    string
	Model       string
}

func (f usageFilter) where() (string, []any) {
	args := []any{f.Days}
	conds := []string{"u.created_at >= now() - make_interval(days => $1)"}
	if f.WorkspaceID != "" {
		args = append(args, f.WorkspaceID)
		conds = append(conds, fmt.Sprintf("u.workspace_id = $%d::uuid", len(args)))
	}
	if f.AgentID != "" {
		args = append(args, f.AgentID)
		conds = append(conds, fmt.Sprintf("u.agent_id = $%d::uuid", len(args)))
	}
	if f.Provider != "" {
		args = append(args, f.Provider)
		conds = append(conds, fmt.Sprintf("u.provider = $%d", len(args)))
	}
	if f.Model != "" {
		args = append(args, f.Model)
		conds = append(conds, fmt.Sprintf("u.model = $%d", len(args)))
	}
	return "WHERE " + strings.Join(conds, " AND "), args
}

type dimModelRow struct {
	ID                                   string
	Name                                 string
	Sub                                  string
	Provider                             string
	Model                                string
	Input, Output, CacheRead, CacheWrite int64
	Tasks, Ticks                         int64
}

type dimAgg struct {
	ID               string  `json:"id,omitempty"`
	Name             string  `json:"name,omitempty"`
	Sub              string  `json:"sub,omitempty"`
	Provider         string  `json:"provider,omitempty"`
	Model            string  `json:"model,omitempty"`
	InputTokens      int64   `json:"input_tokens"`
	OutputTokens     int64   `json:"output_tokens"`
	CacheReadTokens  int64   `json:"cache_read_tokens"`
	CacheWriteTokens int64   `json:"cache_write_tokens"`
	TotalTokens      int64   `json:"total_tokens"`
	Tasks            int64   `json:"tasks"`
	CostUSD          float64 `json:"cost_usd"`
	ReportedUSD      float64 `json:"reported_usd"`
	EstimatedUSD     float64 `json:"estimated_usd"`
	Priced           bool    `json:"priced"`
	UnpricedTokens   int64   `json:"unpriced_tokens"`
}

type costResult struct {
	CostUSD        float64
	ReportedUSD    float64
	EstimatedUSD   float64
	Priced         bool
	UnpricedTokens int64
}

func modelCost(model string, in, out, cr, cw, ticks int64) costResult {
	total := in + out + cr + cw
	if total == 0 {
		return costResult{Priced: true}
	}
	if ticks > 0 {
		usd := float64(ticks) / ticksPerUSD
		return costResult{CostUSD: usd, ReportedUSD: usd, Priced: true}
	}
	if est, ok := pricing.EstimateCostUSD(model, in, out, cr, cw); ok {
		return costResult{CostUSD: est, EstimatedUSD: est, Priced: true}
	}
	return costResult{Priced: false, UnpricedTokens: total}
}

func scanDimModelRows(ctx context.Context, db *pgxpool.Pool, sql string, args []any) ([]dimModelRow, error) {
	rows, err := db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]dimModelRow, 0)
	for rows.Next() {
		var r dimModelRow
		if err := rows.Scan(&r.ID, &r.Name, &r.Sub, &r.Provider, &r.Model,
			&r.Input, &r.Output, &r.CacheRead, &r.CacheWrite, &r.Tasks, &r.Ticks); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func aggregateDim(rows []dimModelRow, keyFn func(r dimModelRow) (key, id, name, sub string)) []dimAgg {
	index := map[string]int{}
	out := make([]dimAgg, 0)
	for _, r := range rows {
		key, id, name, sub := keyFn(r)
		c := modelCost(r.Model, r.Input, r.Output, r.CacheRead, r.CacheWrite, r.Ticks)
		idx, ok := index[key]
		if !ok {
			idx = len(out)
			index[key] = idx
			out = append(out, dimAgg{ID: id, Name: name, Sub: sub})
		}
		a := &out[idx]
		a.InputTokens += r.Input
		a.OutputTokens += r.Output
		a.CacheReadTokens += r.CacheRead
		a.CacheWriteTokens += r.CacheWrite
		a.TotalTokens += r.Input + r.Output + r.CacheRead + r.CacheWrite
		a.Tasks += r.Tasks
		a.CostUSD += c.CostUSD
		a.ReportedUSD += c.ReportedUSD
		a.EstimatedUSD += c.EstimatedUSD
		a.UnpricedTokens += c.UnpricedTokens
		a.Priced = a.Priced || c.Priced
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].TotalTokens == out[j].TotalTokens {
			return out[i].Tasks > out[j].Tasks
		}
		return out[i].TotalTokens > out[j].TotalTokens
	})
	for i := range out {
		if out[i].UnpricedTokens > 0 && out[i].UnpricedTokens == out[i].TotalTokens {
			out[i].Priced = false
		}
	}
	return out
}

func usageByModel(ctx context.Context, db *pgxpool.Pool, f usageFilter) ([]dimAgg, error) {
	where, args := f.where()
	sql := `SELECT u.provider, u.model, '', u.provider, u.model,
  COALESCE(sum(u.input_tokens),0)::bigint, COALESCE(sum(u.output_tokens),0)::bigint,
  COALESCE(sum(u.cache_read_tokens),0)::bigint, COALESCE(sum(u.cache_write_tokens),0)::bigint,
  COALESCE(sum(u.task_count),0)::bigint, COALESCE(sum(u.cost_usd_ticks),0)::bigint
FROM console_ro.usage_events u ` + where + `
GROUP BY u.provider, u.model`
	rows, err := scanDimModelRows(ctx, db, sql, args)
	if err != nil {
		return nil, err
	}
	return aggregateDim(rows, func(r dimModelRow) (string, string, string, string) {
		return r.Provider + "\x00" + r.Model, r.Provider, r.Model, ""
	}), nil
}

func usageByWorkspace(ctx context.Context, db *pgxpool.Pool, f usageFilter) ([]dimAgg, error) {
	where, args := f.where()
	sql := `SELECT u.workspace_id::text, u.workspace_name, '', u.provider, u.model,
  COALESCE(sum(u.input_tokens),0)::bigint, COALESCE(sum(u.output_tokens),0)::bigint,
  COALESCE(sum(u.cache_read_tokens),0)::bigint, COALESCE(sum(u.cache_write_tokens),0)::bigint,
  COALESCE(sum(u.task_count),0)::bigint, COALESCE(sum(u.cost_usd_ticks),0)::bigint
FROM console_ro.usage_events u ` + where + `
GROUP BY u.workspace_id, u.workspace_name, u.provider, u.model`
	rows, err := scanDimModelRows(ctx, db, sql, args)
	if err != nil {
		return nil, err
	}
	return aggregateDim(rows, func(r dimModelRow) (string, string, string, string) {
		return r.ID, r.ID, r.Name, ""
	}), nil
}

func usageByProvider(ctx context.Context, db *pgxpool.Pool, f usageFilter) ([]dimAgg, error) {
	where, args := f.where()
	sql := `SELECT u.provider, u.provider, '', u.provider, u.model,
  COALESCE(sum(u.input_tokens),0)::bigint, COALESCE(sum(u.output_tokens),0)::bigint,
  COALESCE(sum(u.cache_read_tokens),0)::bigint, COALESCE(sum(u.cache_write_tokens),0)::bigint,
  COALESCE(sum(u.task_count),0)::bigint, COALESCE(sum(u.cost_usd_ticks),0)::bigint
FROM console_ro.usage_events u ` + where + `
GROUP BY u.provider, u.model`
	rows, err := scanDimModelRows(ctx, db, sql, args)
	if err != nil {
		return nil, err
	}
	return aggregateDim(rows, func(r dimModelRow) (string, string, string, string) {
		return r.Provider, r.Provider, r.Provider, ""
	}), nil
}

func usageByAgent(ctx context.Context, db *pgxpool.Pool, f usageFilter) ([]dimAgg, error) {
	where, args := f.where()
	sql := `SELECT u.agent_id::text, COALESCE(u.agent_name, '已删除 Agent'), COALESCE(u.workspace_name, ''), u.provider, u.model,
  COALESCE(sum(u.input_tokens),0)::bigint, COALESCE(sum(u.output_tokens),0)::bigint,
  COALESCE(sum(u.cache_read_tokens),0)::bigint, COALESCE(sum(u.cache_write_tokens),0)::bigint,
  COALESCE(sum(u.task_count),0)::bigint, COALESCE(sum(u.cost_usd_ticks),0)::bigint
FROM console_ro.usage_events u ` + where + `
GROUP BY u.agent_id, u.agent_name, u.workspace_name, u.provider, u.model`
	rows, err := scanDimModelRows(ctx, db, sql, args)
	if err != nil {
		return nil, err
	}
	return aggregateDim(rows, func(r dimModelRow) (string, string, string, string) {
		return r.ID, r.ID, r.Name, r.Sub
	}), nil
}

type dayPoint struct {
	Date             string  `json:"date"`
	InputTokens      int64   `json:"input_tokens"`
	OutputTokens     int64   `json:"output_tokens"`
	CacheReadTokens  int64   `json:"cache_read_tokens"`
	CacheWriteTokens int64   `json:"cache_write_tokens"`
	TotalTokens      int64   `json:"total_tokens"`
	Tasks            int64   `json:"tasks"`
	CostUSD          float64 `json:"cost_usd"`
	Priced           bool    `json:"priced"`
}

func usageDaily(ctx context.Context, db *pgxpool.Pool, f usageFilter) ([]dayPoint, error) {
	where, args := f.where()
	sql := `SELECT (u.created_at AT TIME ZONE 'UTC')::date::text, u.provider, u.model,
  COALESCE(sum(u.input_tokens),0)::bigint, COALESCE(sum(u.output_tokens),0)::bigint,
  COALESCE(sum(u.cache_read_tokens),0)::bigint, COALESCE(sum(u.cache_write_tokens),0)::bigint,
  COALESCE(sum(u.task_count),0)::bigint, COALESCE(sum(u.cost_usd_ticks),0)::bigint
FROM console_ro.usage_events u ` + where + `
GROUP BY 1, u.provider, u.model`
	rows, err := db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	byDay := map[string]*dayPoint{}
	for _, d := range dateRangeUTC(f.Days) {
		byDay[d] = &dayPoint{Date: d, Priced: true}
	}
	for rows.Next() {
		var day, provider, model string
		var in, out, cr, cw, tasks, ticks int64
		if err := rows.Scan(&day, &provider, &model, &in, &out, &cr, &cw, &tasks, &ticks); err != nil {
			return nil, err
		}
		p, ok := byDay[day]
		if !ok {
			continue
		}
		c := modelCost(model, in, out, cr, cw, ticks)
		p.InputTokens += in
		p.OutputTokens += out
		p.CacheReadTokens += cr
		p.CacheWriteTokens += cw
		p.TotalTokens += in + out + cr + cw
		p.Tasks += tasks
		p.CostUSD += c.CostUSD
		p.Priced = p.Priced && c.Priced
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	out := make([]dayPoint, 0, f.Days)
	for _, d := range dateRangeUTC(f.Days) {
		out = append(out, *byDay[d])
	}
	return out, nil
}

func totalsFromModels(models []dimAgg) map[string]any {
	var in, out, cr, cw, total, tasks, unpriced int64
	var cost, reported, estimated float64
	allPriced := true
	for _, m := range models {
		in += m.InputTokens
		out += m.OutputTokens
		cr += m.CacheReadTokens
		cw += m.CacheWriteTokens
		total += m.TotalTokens
		tasks += m.Tasks
		cost += m.CostUSD
		reported += m.ReportedUSD
		estimated += m.EstimatedUSD
		unpriced += m.UnpricedTokens
		if m.UnpricedTokens > 0 {
			allPriced = false
		}
	}
	return map[string]any{
		"input_tokens":       in,
		"output_tokens":      out,
		"cache_read_tokens":  cr,
		"cache_write_tokens": cw,
		"total_tokens":       total,
		"tasks":              tasks,
		"cost_usd":           cost,
		"reported_usd":       reported,
		"estimated_usd":      estimated,
		"unpriced_tokens":    unpriced,
		"all_priced":         allPriced,
	}
}
