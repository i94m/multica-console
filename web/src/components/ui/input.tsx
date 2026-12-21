import * as React from "react";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        "flex h-9 w-full rounded-[9px] border border-[rgba(18,19,24,0.12)] bg-surface px-3 py-1.5 text-xs text-ink transition-all placeholder:text-ink-faint focus-visible:border-cobalt focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cobalt/10 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      ref={ref}
      {...props}
    />
  ),
);
Input.displayName = "Input";

const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, children, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        "flex h-9 w-full cursor-pointer appearance-none rounded-[9px] border border-line bg-surface bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 width=%2216%22 height=%2216%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22%238D9099%22 stroke-width=%222%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22m6 9 6 6 6-6%22/%3E%3C/svg%3E')] bg-[length:14px] bg-[right_0.65rem_center] bg-no-repeat py-1.5 pl-3 pr-8 text-xs font-semibold text-ink-soft transition-all focus-visible:border-cobalt focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cobalt/10 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  ),
);
Select.displayName = "Select";

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        "flex min-h-24 w-full rounded-[9px] border border-[rgba(18,19,24,0.12)] bg-surface px-3 py-2.5 text-xs text-ink placeholder:text-ink-faint focus-visible:border-cobalt focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-cobalt/10",
        className,
      )}
      {...props}
    />
  ),
);
Textarea.displayName = "Textarea";

export { Input, Select, Textarea };
