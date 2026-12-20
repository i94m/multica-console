import { cn } from "@/lib/utils";

const gradients = [
  "from-indigo-500 to-sky-400",
  "from-emerald-500 to-teal-300",
  "from-orange-500 to-amber-300",
  "from-fuchsia-500 to-pink-400",
  "from-violet-500 to-indigo-400",
  "from-cyan-500 to-blue-400",
  "from-rose-500 to-orange-300",
  "from-lime-500 to-emerald-400",
];

function hashString(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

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
  const grad = gradients[hashString(name || "?") % gradients.length];
  const sizes = {
    xs: "h-6 w-6 text-[10px] rounded-lg",
    sm: "h-8 w-8 text-[11px] rounded-xl",
    md: "h-10 w-10 text-sm rounded-2xl",
    lg: "h-14 w-14 text-lg rounded-[18px]",
    xl: "h-20 w-20 text-2xl rounded-[24px]",
  };
  const initial = (name || "?").trim().slice(0, 1).toUpperCase();
  return (
    <div className={cn("relative inline-flex shrink-0", className)}>
      <div
        className={cn(
          "flex items-center justify-center bg-gradient-to-br font-display font-bold text-white shadow-sm",
          grad,
          sizes[size],
        )}
      >
        {initial}
      </div>
      {status && (
        <span
          className={cn(
            "absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white",
            status === "online" || status === "idle"
              ? "bg-emerald-500"
              : status === "working"
                ? "bg-sky-500"
                : "bg-slate-300",
          )}
        />
      )}
    </div>
  );
}
