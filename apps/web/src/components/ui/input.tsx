import * as React from "react";
import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

/* Ultra: filled fields, no resting border; focus draws a crisp brand ring. */
export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => (
    <input
      type={type}
      ref={ref}
      className={cn(
        "flex h-12 w-full rounded-2xl border border-transparent bg-neutral-100 px-4 py-2 text-[15px] text-neutral-900 placeholder:text-neutral-500",
        "dark:bg-neutral-900 dark:text-neutral-50 dark:placeholder:text-neutral-500",
        "focus-visible:outline-none focus-visible:border-brand-500 focus-visible:bg-white focus-visible:ring-4 focus-visible:ring-brand-500/15 dark:focus-visible:bg-neutral-900",
        "disabled:cursor-not-allowed disabled:opacity-50",
        "aria-invalid:border-red-500 aria-invalid:ring-red-500/15",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";
