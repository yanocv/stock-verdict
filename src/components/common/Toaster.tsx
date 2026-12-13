'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Info, WifiOff, X, XCircle, type LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToastStore, type Toast, type ToastType } from '@/state/toastStore';

const ICON: Record<ToastType, LucideIcon> = {
  default: Info,
  success: CheckCircle2,
  error: XCircle,
  offline: WifiOff,
};

function ToastItem({ toast }: { toast: Toast }) {
  const t = useTranslations('common');
  const dismiss = useToastStore((s) => s.dismiss);
  const Icon = ICON[toast.type];

  useEffect(() => {
    if (toast.duration === null) {
      return;
    }
    const timer = setTimeout(() => dismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, dismiss]);

  return (
    <div
      role={toast.type === 'error' ? 'alert' : 'status'}
      className="pointer-events-auto flex w-[380px] max-w-full items-center gap-2.5 rounded-lg bg-inverse py-2.5 pl-3.5 pr-2 text-note text-primary-foreground shadow-popover"
    >
      <Icon className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 flex-1">{toast.message}</p>
      {toast.action && (
        <Button
          variant="ghost"
          size="sm"
          className="h-auto px-2 py-1 text-chart-range hover:bg-primary-foreground/10"
          onClick={() => {
            toast.action?.onClick();
            dismiss(toast.id);
          }}
        >
          {toast.action.label}
        </Button>
      )}
      <Button
        variant="ghost"
        size="icon-sm"
        className="size-6 text-primary-foreground/70 hover:bg-primary-foreground/10 hover:text-primary-foreground"
        onClick={() => dismiss(toast.id)}
        aria-label={t('close')}
      >
        <X />
      </Button>
    </div>
  );
}

/** Toasts stack bottom left on desktop, bottom centre on mobile */
export function Toaster() {
  const t = useTranslations('common');
  const toasts = useToastStore((s) => s.toasts);
  return (
    <section
      aria-label={t('toastRegion')}
      className="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-center gap-2 md:inset-x-auto md:left-page md:items-start"
    >
      {toasts.map((toast) => (
        <ToastItem key={toast.id} toast={toast} />
      ))}
    </section>
  );
}
