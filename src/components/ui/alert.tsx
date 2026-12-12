import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Figma part "Alert": a message inside the page, about the page. Info, Success,
 * Warning, Error; optional title and action (a small Button, e.g. Retry).
 * Fills the content area.
 */
const alertVariants = cva("flex w-full items-start gap-2.5 rounded-lg border px-4 py-3 text-body", {
  variants: {
    variant: {
      info: "border-info-border bg-info text-info-foreground",
      success: "border-success-border bg-success text-success-foreground",
      warning: "border-warning-border bg-warning-bg text-warning-foreground",
      error: "border-error-border bg-error text-error-foreground",
    },
  },
  defaultVariants: { variant: "info" },
});

type AlertVariant = NonNullable<VariantProps<typeof alertVariants>["variant"]>;

const ICON: Record<AlertVariant, LucideIcon> = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  error: XCircle,
};

interface AlertProps extends Omit<React.HTMLAttributes<HTMLDivElement>, "title">, VariantProps<typeof alertVariants> {
  title?: React.ReactNode;
  /** Small button on the right, e.g. Retry */
  action?: React.ReactNode;
}

function Alert({ className, variant, title, action, children, ...props }: AlertProps) {
  const Icon = ICON[variant ?? "info"];
  return (
    <div role={variant === "error" ? "alert" : "status"} className={cn(alertVariants({ variant }), className)} {...props}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export { Alert, alertVariants, type AlertVariant };
