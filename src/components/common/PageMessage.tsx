import type { ReactNode } from 'react';
import { AlertTriangle, SearchX } from 'lucide-react';
import { cn } from '@/lib/utils';

const ICON = { error: AlertTriangle, notFound: SearchX } as const;

type Props = {
  type: keyof typeof ICON;
  title: string;
  lines?: string[];
  /** Button or link under the text */
  action?: ReactNode;
};

/** One message layout for the error and not-found screens */
export function PageMessage({ type, title, lines = [], action }: Props) {
  const Icon = ICON[type];
  return (
    <div className="flex flex-col items-center gap-3 text-center py-16 px-6">
      <Icon className={cn('w-10 h-10', type === 'error' ? 'text-destructive' : 'text-muted-foreground')} aria-hidden />
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      {lines.map((line) => (
        <p key={line} className="text-sm text-muted-foreground max-w-md">{line}</p>
      ))}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

/** PageMessage centred on a full-height screen (no header available) */
export function FullPageMessage(props: Props) {
  return (
    <div className="min-h-screen flex items-center justify-center">
      <PageMessage {...props} />
    </div>
  );
}
