import * as React from "react";

import { cn } from "@/lib/utils";

export type InputProps = React.InputHTMLAttributes<HTMLInputElement>;

/** Figma part "Input": 40 high, strong border, focus ring, red border and background when aria-invalid */
const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-input w-full rounded-md border border-input bg-card px-3 text-body text-foreground placeholder:text-placeholder transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)] aria-invalid:border-border-error aria-invalid:bg-error disabled:cursor-not-allowed disabled:bg-hover disabled:text-placeholder file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
          className
        )}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = "Input";

export { Input };
