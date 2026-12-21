import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] font-sans text-xs font-bold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cobalt/40 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bg-cobalt text-white shadow-[0_6px_16px_-10px_rgba(47,75,255,0.8)] hover:bg-cobalt-600",
        brand: "bg-cobalt text-white shadow-[0_6px_16px_-10px_rgba(47,75,255,0.8)] hover:bg-cobalt-600",
        ink: "bg-cobalt text-white shadow-[0_6px_16px_-10px_rgba(47,75,255,0.8)] hover:bg-cobalt-600",
        secondary: "border border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
        outline: "border border-line bg-surface text-ink-soft hover:border-line-strong hover:text-ink",
        ghost: "text-ink-muted hover:bg-black/[0.04] hover:text-ink",
        destructive: "bg-danger text-white hover:brightness-95",
        lime: "border border-black/20 bg-lime text-ink hover:brightness-95",
        link: "text-cobalt-700 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-3.5",
        sm: "h-8 px-3 text-[11px]",
        lg: "h-10 px-5 text-[13px]",
        icon: "h-9 w-9 p-0",
        "icon-sm": "h-8 w-8 p-0",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
