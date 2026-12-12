import * as React from 'react';

import { cn } from '@/lib/utils';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          'flex min-h-[60px] w-full rounded-md py-2 border border-input bg-card px-3 text-body text-foreground placeholder:text-placeholder transition-colors focus-visible:border-ring focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)] aria-invalid:border-border-error disabled:cursor-not-allowed disabled:bg-hover disabled:text-placeholder',
          className,
        )}
        ref={ref}
        {...props}
      />
    );
  },
);
Textarea.displayName = 'Textarea';

export { Textarea };
