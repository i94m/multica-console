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
        success: "border-[rgba(11,122,83,0.16)] bg-[#EAF7F0] text-positive",
        warning: "border-[rgba(154,91,11,0.14)] bg-[#FCF3E4] text-warning",
        destructive: "border-[rgba(180,35,24,0.14)] bg-[#FDEDEA] text-danger",
        info: "border-[rgba(44,143,224,0.16)] bg-[#EAF4FD] text-sky",
        violet: "border-[rgba(110,90,232,0.14)] bg-[#F0EDFF] text-violet",
        lime: "border-black/20 bg-lime text-ink",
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
