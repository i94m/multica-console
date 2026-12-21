import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-[9px] border border-[rgba(18,19,24,0.12)] bg-surface px-3 py-1.5 text-xs text-ink shadow-none transition-all placeholder:text-ink-faint focus-visible:border-cobalt focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cobalt/10 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Input.displayName = "Input";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-24 w-full rounded-[9px] border border-[rgba(18,19,24,0.12)] bg-surface px-3 py-2.5 text-xs text-ink placeholder:text-ink-faint focus-visible:border-cobalt focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cobalt/10 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

export { Input, Textarea };
