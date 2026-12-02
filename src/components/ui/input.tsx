import * as React from "react";
import { cn } from "@/lib/utils";

const base =
  "w-full rounded-ctl border border-line bg-surface px-4 text-[15px] text-ink placeholder:text-sub/70 focus-visible:outline-red";

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => <input ref={ref} className={cn(base, "h-11", className)} {...props} />
);
Input.displayName = "Input";

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => <textarea ref={ref} className={cn(base, "py-3 min-h-[96px] resize-y", className)} {...props} />
);
Textarea.displayName = "Textarea";

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {hint ? <span className="block text-xs text-sub">{hint}</span> : null}
    </label>
  );
}
