import * as React from "react";
import { ChevronRight, Loader2, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin", className)} />;
}

export function LoadingBlock({ label = "正在加载数据..." }: { label?: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <div className="relative flex h-12 w-12 items-center justify-center">
        <div className="absolute inset-0 rounded-full border-2 border-brand-100" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand-500" />
        <div className="h-2 w-2 rounded-full bg-brand-500" />
      </div>
      <span className="text-xs font-medium tracking-wide text-ink-muted">{label}</span>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center gap-3 rounded-[28px] border border-dashed border-red-200 bg-red-50/40 text-sm text-red-600">
      <span className="font-medium">{message}</span>
      {onRetry && (
        <button
          className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink shadow-sm transition hover:shadow"
          onClick={onRetry}
        >
          <RefreshCw className="h-3.5 w-3.5" /> 重试
        </button>
      )}
    </div>
  );
}

export function EmptyBlock({ title = "暂无数据", description }: { title?: string; description?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-3xl border border-dashed border-black/10 bg-black/[0.015] px-6 py-12 text-center">
      <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-lg shadow-sm">∅</div>
      <p className="text-sm font-semibold text-ink-soft">{title}</p>
      {description && <p className="text-xs text-ink-muted">{description}</p>}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  children,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-7 animate-fade-up">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="max-w-2xl space-y-2">
          {eyebrow && (
            <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-brand-500" />
              {eyebrow}
            </div>
          )}
          <h1 className="font-display text-3xl font-extrabold leading-[1.1] tracking-[-0.035em] text-ink md:text-[38px]">
            {title}
          </h1>
          {description && <p className="text-sm leading-relaxed text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <div className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-black/[0.06] bg-white/70 px-3 py-1.5 text-[11px] font-medium text-ink-muted backdrop-blur">
      {items.map((it, i) => (
        <React.Fragment key={i}>
          {i > 0 && <ChevronRight className="h-3 w-3 text-ink-faint" />}
          {it.to ? (
            <Link to={it.to} className="transition-colors hover:text-ink">
              {it.label}
            </Link>
          ) : (
            <span className="text-ink">{it.label}</span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export function SectionTabs({
  tabs,
  active,
  onChange,
  variant = "light",
  className,
}: {
  tabs: { key: string; label: string; count?: number }[];
  active: string;
  onChange: (key: string) => void;
  variant?: "light" | "dark";
  className?: string;
}) {
  const dark = variant === "dark";
  return (
    <div
      className={cn(
        "hide-scrollbar mb-4 inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1",
        dark ? "bg-white/10 backdrop-blur" : "bg-black/[0.045]",
        className,
      )}
    >
      {tabs.map((t) => {
        const isActive = active === t.key;
        return (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-200",
              isActive
                ? dark
                  ? "bg-white text-ink shadow-sm"
                  : "bg-white text-ink shadow-sm ring-1 ring-black/[0.04]"
                : dark
                  ? "text-white/60 hover:text-white"
                  : "text-ink-muted hover:bg-black/[0.04] hover:text-ink",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                  isActive
                    ? dark
                      ? "bg-black/[0.06] text-ink-soft"
                      : "bg-black/[0.05] text-ink-muted"
                    : dark
                      ? "bg-white/10 text-white/60"
                      : "bg-black/[0.05] text-ink-muted",
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
