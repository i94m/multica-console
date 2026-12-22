import * as React from "react";
import { toneClass, type Tone } from "@/lib/tone";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "@/i18n";

export function Ribbon({ children, className, style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <section className={className ? `ribbon ${className}` : "ribbon"} style={style}>
      {children}
    </section>
  );
}

export function RibbonCell({
  label,
  value,
  unit,
  sub,
  tone = "cobalt",
  meter,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  unit?: string;
  sub?: React.ReactNode;
  tone?: Tone;
  meter?: number;
}) {
  return (
    <div className="ribbon-cell">
      <div className="ribbon-label">
        <span className="min-w-0 truncate">{label}</span>
        <i className="mini" style={{ background: `var(--${tone})` }} />
      </div>
      <div className="ribbon-value">
        {value}
        {unit && <small>{unit}</small>}
      </div>
      {meter !== undefined && (
        <div className="meter">
          <i style={{ width: `${Math.max(0, Math.min(100, meter * 100))}%`, background: `var(--${tone})` }} />
        </div>
      )}
      {sub && (
        <div className="ribbon-sub" style={meter !== undefined ? { marginTop: 7 } : undefined}>
          {sub}
        </div>
      )}
    </div>
  );
}

export function TickMeter({ total, on }: { total: number; on: number }) {
  const n = Math.max(0, total || 0);
  return (
    <div className="tickmeter" aria-hidden="true">
      {Array.from({ length: n }).map((_, i) => (
        <i key={i} className={i < on ? "on" : "off"} />
      ))}
    </div>
  );
}

export function SegBar({
  segments,
  height = 9,
}: {
  segments: { value: number; color: string; label?: string }[];
  height?: number;
}) {
  const total = segments.reduce((acc, s) => acc + Math.max(0, s.value), 0) || 1;
  return (
    <div className="segbar" style={{ height }}>
      {segments
        .filter((s) => s.value > 0)
        .map((s, i) => (
          <i key={i} style={{ width: `${(s.value / total) * 100}%`, background: s.color }} title={s.label} />
        ))}
    </div>
  );
}

export function NoteStrip({
  lead,
  items,
}: {
  lead?: string;
  items: React.ReactNode[];
}) {
  const { t } = useI18n();
  return (
    <div className="note-strip">
      <span className="lead">{t(lead ?? "口径")}</span>
      {items.map((it, i) => (
        <span key={i}>{it}</span>
      ))}
    </div>
  );
}

export function PageFoot({ left, right }: { left: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="page-foot">
      <span>
        <i />
        {left}
      </span>
      {right != null && <span>{right}</span>}
    </div>
  );
}

export function SegTabs({
  tabs,
  active,
  onChange,
}: {
  tabs: { key: string; label: string }[];
  active: string;
  onChange: (key: string) => void;
}) {
  return (
    <Tabs value={active} onValueChange={onChange} className="contents">
      <TabsList className="subtab-mini">
        {tabs.map((t) => (
          <TabsTrigger key={t.key} value={t.key} className={active === t.key ? "active" : ""}>
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}

export function ToneAvatar({
  name,
  size = "md",
  status,
  className,
}: {
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  status?: "online" | "offline" | "working" | "idle";
  className?: string;
}) {
  const sizes: Record<string, string> = {
    xs: "h-6 w-6 rounded-md text-[10px]",
    sm: "h-7 w-7 rounded-[7px] text-[11px]",
    md: "h-9 w-9 rounded-[9px] text-xs",
    lg: "h-11 w-11 rounded-[11px] text-base",
    xl: "h-14 w-14 rounded-[13px] text-xl",
  };
  const initial = (name || "?").trim().slice(0, 1).toUpperCase();
  return (
    <span className={`relative inline-flex shrink-0 ${className ?? ""}`}>
      <span
        className={`flex items-center justify-center border font-display font-extrabold ${toneClass(name)} ${sizes[size]}`}
      >
        {initial}
      </span>
      {status && (
        <span
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-[3px] border-2 border-surface"
          style={{
            background:
              status === "online" || status === "idle"
                ? "var(--status-online)"
                : status === "working"
                  ? "var(--sky)"
                  : "var(--neutral-mark)",
          }}
        />
      )}
    </span>
  );
}
