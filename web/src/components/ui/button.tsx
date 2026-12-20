import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-45 active:scale-[0.97]",
  {
    variants: {
      variant: {
        default: "bg-brand-500 text-white shadow-[0_10px_24px_-10px_rgba(91,91,245,0.75)] hover:bg-brand-600",
        ink: "bg-ink text-white shadow-[0_8px_20px_-10px_rgba(17,19,24,0.65)] hover:bg-ink-soft",
        brand: "bg-brand-500 text-white shadow-[0_10px_24px_-10px_rgba(91,91,245,0.8)] hover:bg-brand-600",
        secondary: "bg-white text-ink border border-black/[0.08] shadow-sm hover:border-black/15 hover:bg-white",
        outline: "border border-black/[0.09] bg-white/70 text-ink backdrop-blur hover:bg-white",
        ghost: "text-ink-muted hover:bg-black/[0.05] hover:text-ink",
        destructive: "bg-red-500 text-white hover:bg-red-600",
        lime: "bg-acid text-ink hover:bg-[#c9e85a]",
        link: "text-brand-600 underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-5",
        sm: "h-8 px-3.5 text-xs",
        lg: "h-12 px-7 text-[15px]",
        icon: "h-10 w-10",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />
  ),
);
Button.displayName = "Button";

export { Button, buttonVariants };
