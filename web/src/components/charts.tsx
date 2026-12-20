export const CHART_COLORS = [
  "#5b5bf5",
  "#14b8a6",
  "#ff7a59",
  "#f59e0b",
  "#57b8ff",
  "#a78bfa",
  "#a3c43a",
  "#fb7185",
  "#38bdf8",
  "#d97706",
];

export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
  dark = false,
}: {
  active?: boolean;
  payload?: any[];
  label?: any;
  formatter?: (value: any, name: string) => string;
  dark?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div
      className={
        dark
          ? "min-w-[160px] rounded-2xl border border-white/10 bg-white/95 px-3.5 py-3 text-xs text-ink shadow-lift"
          : "min-w-[160px] rounded-2xl border border-black/[0.06] bg-white/95 px-3.5 py-3 text-xs text-ink shadow-lift backdrop-blur"
      }
    >
      {label !== undefined && <div className="mb-2 text-[11px] font-bold text-ink">{label}</div>}
      <div className="space-y-1.5">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-ink-muted">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: entry.color || entry.fill }}
              />
              {entry.name}
            </span>
            <span className="font-bold tabular-nums text-ink">
              {formatter ? formatter(entry.value, entry.name) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
