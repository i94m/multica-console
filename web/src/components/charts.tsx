export const CHART_COLORS = [
  "var(--sky)",
  "var(--teal)",
  "var(--amber)",
  "var(--violet)",
  "var(--rose)",
  "var(--sky)",
  "var(--chart-olive)",
  "var(--chart-orange)",
  "var(--positive)",
  "var(--warning)",
];

export function categoryColor(key: string) {
  let index = 0;
  for (const char of key) index = (index * 31 + char.charCodeAt(0)) >>> 0;
  return CHART_COLORS[index % CHART_COLORS.length];
}

export const CHART_GRID = "var(--line)";
export const CHART_AXIS = "var(--ink-faint)";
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
    <div className="min-w-[160px] rounded-[8px] border border-line bg-surface px-3 py-2.5 text-[11px] text-ink shadow-float">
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
