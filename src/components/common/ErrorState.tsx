import type { ReactNode } from 'react';
import { Clock, Lock, Map as MapIcon, Server, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Tone sets the icon and its circle colour */
const TONE = {
  neutral: { icon: MapIcon, className: 'bg-subtle text-muted-foreground' },
  info: { icon: Lock, className: 'bg-info text-link' },
  warning: { icon: Clock, className: 'bg-wait text-wait-foreground' },
  error: { icon: Server, className: 'bg-avoid text-avoid-foreground' },
} as const;

export type ErrorTone = keyof typeof TONE;

type Props = {
  tone: ErrorTone;
  /** Small caps line above the title: 404, SERVER ERROR, TIMEOUT … */
  code: string;
  title: string;
  body: string;
  /** Error ID and time, for the user to send us */
  detail?: string;
  /** Other icon than the tone's (e.g. wifi-off for offline) */
  icon?: LucideIcon;
  /** Primary button, then an optional Secondary one */
  actions?: ReactNode;
  className?: string;
};

/**
 * Figma part "Error state": a whole page (or one card) that can't show its
 * content: 404, 401, 403, 429, 500, 503, 504, offline, stock not found.
 */
export function ErrorState({ tone, code, title, body, detail, icon, actions, className }: Props) {
  const Icon = icon ?? TONE[tone].icon;
  return (
    <div className={cn('mx-auto flex max-w-lg flex-col items-center gap-2.5 px-6 py-14 text-center', className)}>
      <span className={cn('flex size-14 items-center justify-center rounded-full', TONE[tone].className)}>
        <Icon className="size-[26px]" aria-hidden />
      </span>
      <p className="text-label uppercase text-subtle-foreground">{code}</p>
      <h1 className="text-[22px] font-bold leading-[30px]">{title}</h1>
      <p className="text-muted-foreground">{body}</p>
      {detail && <p className="text-caption text-subtle-foreground">{detail}</p>}
      {actions && <div className="flex flex-wrap justify-center gap-2 pt-1.5">{actions}</div>}
    </div>
  );
}
