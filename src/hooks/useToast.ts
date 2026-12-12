'use client';

import { useTranslations } from 'next-intl';
import { TOAST_MS, useToastStore, type ToastAction } from '@/state/toastStore';

/**
 * Show a toast (Figma part "Toast"): short feedback after an action.
 * `undo` shows "Undo" for 6 s, e.g. after a delete.
 */
export function useToast() {
  const t = useTranslations('common');
  const show = useToastStore((s) => s.show);
  return {
    info: (message: string, action?: ToastAction) => show({ type: 'default', message, action }),
    success: (message: string, action?: ToastAction) => show({ type: 'success', message, action }),
    error: (message: string, action?: ToastAction) => show({ type: 'error', message, action }),
    offline: (message: string) => show({ type: 'offline', message }),
    undo: (message: string, onUndo: () => void) =>
      show({ type: 'success', message, action: { label: t('toastUndo'), onClick: onUndo }, duration: TOAST_MS.undo }),
  };
}
