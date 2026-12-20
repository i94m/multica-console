import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none transition-colors",
  {
    variants: {
      variant: {
        default: "border border-brand-200/70 bg-brand-50 text-brand-700",
        secondary: "bg-black/[0.05] text-ink-soft",
        outline: "border border-black/[0.09] bg-white/60 text-ink-muted",
        success: "border border-emerald-600/15 bg-emerald-50 text-emerald-700",
        warning: "border border-amber-600/15 bg-amber-50 text-warning",
        destructive: "border border-red-600/15 bg-red-50 text-danger",
        info: "border border-sky-600/15 bg-sky-50 text-sky-700",
        violet: "border border-violet-600/15 bg-violet-50 text-violet-700",
        lime: "bg-acid text-ink",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
