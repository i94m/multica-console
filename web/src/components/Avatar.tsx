import { cn } from "@/lib/utils";
import { toneClass } from "@/lib/tone";
import { Avatar as AvatarRoot, AvatarFallback } from "@/components/ui/avatar";

export function Avatar({
  name,
  size = "md",
  className,
  status,
}: {
  name: string;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  status?: "online" | "offline" | "working" | "idle";
}) {
  const sizes = {
    xs: "h-6 w-6 text-[10px] rounded-md",
    sm: "h-7 w-7 text-[11px] rounded-[7px]",
    md: "h-9 w-9 text-xs rounded-[9px]",
    lg: "h-11 w-11 text-base rounded-[11px]",
    xl: "h-14 w-14 text-xl rounded-[13px]",
  };
  const initial = (name || "?").trim().slice(0, 1).toUpperCase();
  return (
    <AvatarRoot className={cn("relative inline-flex shrink-0 overflow-visible", sizes[size], className)}>
      <AvatarFallback
        className={cn(
          "flex h-full w-full items-center justify-center rounded-[inherit] border font-display font-extrabold",
          toneClass(name),
        )}
      >
        {initial}
      </AvatarFallback>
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
    </AvatarRoot>
  );
}
