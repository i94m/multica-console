export const CHART_COLORS = [
  "#2F4BFF",
  "#0E9E8A",
  "#C67A06",
  "#6E5AE8",
  "#C94F7C",
  "#2C8FE0",
  "#8A9A33",
  "#B45309",
  "#0B7A53",
  "#9A5B0B",
];

export const CHART_GRID = "rgba(18,19,24,0.07)";
export const CHART_AXIS = "#8D9099";
export const CHART_MONO = "ui-monospace, SFMono-Regular, Menlo, monospace";

export const axisTick = { fontSize: 8.5, fill: CHART_AXIS, fontFamily: CHART_MONO } as const;

export function ChartTooltip({
  active,
  payload,
  label,
  formatter,
}: {
  active?: boolean;
  payload?: any[];
  label?: any;
  formatter?: (value: any, name: string) => string;
}) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="min-w-[160px] rounded-[8px] border border-line bg-white/95 px-3 py-2.5 text-[11px] text-ink shadow-float backdrop-blur">
      {label !== undefined && <div className="mb-1.5 font-mono text-[10px] font-semibold text-ink">{label}</div>}
      <div className="space-y-1.5">
        {payload.map((entry, i) => (
          <div key={i} className="flex items-center justify-between gap-5">
            <span className="flex items-center gap-1.5 text-ink-muted">
              <span
                className="inline-block h-1.5 w-1.5 rounded-[2px]"
                style={{ backgroundColor: entry.color || entry.fill }}
              />
              {entry.name}
            </span>
            <span className="font-mono text-[10.5px] font-semibold tabular-nums text-ink">
              {formatter ? formatter(entry.value, entry.name) : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
