import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-[6px] border px-2 font-mono text-[9.5px] font-semibold leading-none",
  {
    variants: {
      variant: {
        default: "border-cobalt-100 bg-cobalt-50 text-cobalt-700",
        secondary: "border-line bg-paper text-ink-muted",
        outline: "border-line bg-surface text-ink-muted",
        success: "border-line bg-positive-50 text-positive",
        warning: "border-line bg-warning-50 text-warning",
        destructive: "border-line bg-danger-50 text-danger",
        info: "border-line bg-sky-50 text-sky",
        violet: "border-line bg-violet-50 text-violet",
        lime: "border-black/20 bg-lime text-on-lime",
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
