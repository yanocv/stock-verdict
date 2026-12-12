import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { Loader2 } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Figma part "Button" (00 Common): Primary, Secondary, Ghost, Danger; sizes
 * L 44, M 36, S 32; grey when disabled; `loading` = spinner + disabled, label and colour stay.
 * shadcn names are kept: default = Primary, outline = Secondary, destructive = Danger.
 */
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-semibold transition-colors disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover disabled:bg-disabled disabled:text-placeholder aria-busy:disabled:bg-primary aria-busy:disabled:text-primary-foreground",
        outline:
          "border border-border-strong bg-card text-foreground hover:bg-hover disabled:border-border disabled:text-placeholder aria-busy:disabled:border-border-strong aria-busy:disabled:text-foreground",
        ghost:
          "text-link hover:bg-info disabled:text-placeholder",
        destructive:
          "bg-destructive text-destructive-foreground hover:bg-avoid-foreground disabled:bg-disabled disabled:text-placeholder",
        secondary:
          "bg-subtle text-foreground hover:bg-disabled disabled:text-placeholder",
        link: "h-auto px-0 text-link underline-offset-4 hover:underline disabled:text-placeholder",
        /** One option of a Segmented control; aria-pressed marks the chosen one */
        segment:
          "rounded-sm text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-foreground aria-pressed:shadow-card",
        /** Figma part "Tag" when clickable (try-tickers on Home): page grey, hover bg/hover */
        tag:
          "rounded-sm border border-border bg-background font-normal text-muted-foreground hover:bg-hover hover:text-foreground",
      },
      size: {
        lg: "h-control-l px-[18px] text-body",
        default: "h-control-m px-3.5 text-body",
        sm: "h-control-s px-3 text-note",
        icon: "size-control-m",
        "icon-sm": "size-control-s",
        segment: "h-7 px-3 text-note",
        tag: "h-[22px] gap-1 px-2 text-caption",
      },
    },
    compoundVariants: [
      // Icon buttons (bell, close, menu) keep the text colour, not the link colour
      { variant: "ghost", size: ["icon", "icon-sm"], class: "text-foreground hover:bg-hover" },
    ],
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  /** Sending: spinner before the label, button disabled */
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading = false, disabled, children, ...props }, ref) => {
    const classes = cn(buttonVariants({ variant, size, className }));
    if (asChild) {
      return <Slot className={classes} ref={ref} {...props}>{children}</Slot>;
    }
    return (
      <button className={classes} ref={ref} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
        {loading && <Loader2 className="animate-spin" aria-hidden />}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
