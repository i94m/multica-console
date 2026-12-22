import * as React from "react";
import { ChevronRight, RefreshCw } from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "@/i18n";

export function Spinner({ className }: { className?: string }) {
  return <span className={cn("inline-block h-4 w-4 animate-spin rounded-[4px] border-2 border-cobalt-100 border-t-cobalt", className)} />;
}

export function LoadingBlock({ label }: { label?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[46vh] flex-col items-center justify-center gap-3.5">
      <Spinner />
      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-faint">{t(label ?? "正在加载数据...")}</span>
    </div>
  );
}

export function ErrorBlock({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-[240px] flex-col items-center justify-center gap-3 rounded-[14px] border border-dashed border-line bg-paper px-6 py-10 text-xs text-danger">
      <span className="font-medium">{message}</span>
      {onRetry && (
        <Button type="button" variant="secondary" size="sm" onClick={onRetry}>
          <RefreshCw className="h-3.5 w-3.5" /> {t("重试")}
        </Button>
      )}
    </div>
  );
}

export function EmptyBlock({ title, description }: { title?: string; description?: string }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-col items-center justify-center gap-1.5 rounded-[14px] border border-dashed border-line bg-paper px-6 py-12 text-center">
      <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-faint">EMPTY</span>
      <p className="text-sm font-bold text-ink-soft">{t(title ?? "暂无数据")}</p>
      {description && <p className="text-xs text-ink-muted">{description}</p>}
    </div>
  );
}

export function PageHeader({
  index,
  eyebrow,
  suffix,
  title,
  description,
  actions,
  children,
}: {
  index?: string;
  eyebrow?: React.ReactNode;
  suffix?: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section className="masthead animate-fade-up">
      <div className="min-w-0">
        {eyebrow && (
          <div className="eyebrow">
            {index && (
              <>
                <span className="idx">{index}</span>
                <span className="sep">/</span>
              </>
            )}
            <span>{eyebrow}</span>
            {suffix && (
              <>
                <span className="sep">·</span>
                <span>{suffix}</span>
              </>
            )}
          </div>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {actions && <div className="actions">{actions}</div>}
      {children}
    </section>
  );
}

export function Breadcrumb({ items }: { items: { label: string; to?: string }[] }) {
  return (
    <div className="mb-4 inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-[0.08em] text-ink-faint">
      {items.map((it, i) => (
        <React.Fragment key={i}>
          {i > 0 && <ChevronRight className="h-3 w-3 text-ink-faint" />}
          {it.to ? (
            <Link to={it.to} className="transition-colors hover:text-ink">
              {it.label}
            </Link>
          ) : (
            <span className="text-ink-soft">{it.label}</span>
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
  className,
}: {
  tabs: { key: string; label: string; count?: number }[];
  active: string;
  onChange: (key: string) => void;
  variant?: "light" | "dark";
  className?: string;
}) {
  return (
    <Tabs value={active} onValueChange={onChange} className="contents">
      <TabsList className={cn("cat-index hide-scrollbar", className)}>
        {tabs.map((t) => {
          const isActive = active === t.key;
          return (
            <TabsTrigger key={t.key} value={t.key} className={isActive ? "active" : ""}>
              {t.label}
              {t.count !== undefined && (
                <span className="cnt">{t.count < 100 ? String(t.count).padStart(2, "0") : t.count}</span>
              )}
            </TabsTrigger>
          );
        })}
      </TabsList>
    </Tabs>
  );
}
