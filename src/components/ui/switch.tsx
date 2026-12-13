"use client";

import * as React from "react";

import { cn } from "@/lib/utils";

interface SwitchProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onChange"> {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}

/** On / off switch (shadcn "Switch", hand-written): a button with role="switch"; label it with aria-label or a <label htmlFor> */
const Switch = React.forwardRef<HTMLButtonElement, SwitchProps>(({ checked, onCheckedChange, className, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={() => onCheckedChange(!checked)}
    className={cn(
      "inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)] disabled:cursor-not-allowed disabled:opacity-50",
      checked ? "bg-primary" : "bg-border-strong",
      className
    )}
    {...props}
  >
    <span
      aria-hidden
      className={cn("block size-5 rounded-full bg-card shadow-sm transition-transform", checked ? "translate-x-5" : "translate-x-0")}
    />
  </button>
));
Switch.displayName = "Switch";

export { Switch };
