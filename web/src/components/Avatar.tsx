import { cn } from "@/lib/utils";
import { toneClass } from "@/lib/tone";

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
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span
        className={cn(
          "flex items-center justify-center border font-display font-extrabold",
          toneClass(name),
          sizes[size],
        )}
      >
        {initial}
      </span>
      {status && (
        <span
          className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-[3px] border-2 border-white"
          style={{
            background:
              status === "online" || status === "idle"
                ? "#0FA968"
                : status === "working"
                  ? "var(--sky)"
                  : "rgba(18,19,24,.22)",
          }}
        />
      )}
    </span>
  );
}
