import { create } from 'zustand';

/** Toast types from Figma part "Toast" */
export type ToastType = 'default' | 'success' | 'error' | 'offline';

export type ToastAction = { label: string; onClick: () => void };

export type Toast = {
  id: number;
  type: ToastType;
  message: string;
  action?: ToastAction;
  /** ms until it closes by itself; null = stays until closed */
  duration: number | null;
};

/**
 * Rules of behaviour (05 Design §5): success and info close after 4 s, errors
 * (and offline) stay until closed, a delete's Undo shows for 6 s.
 */
export const TOAST_MS = { short: 4000, undo: 6000 } as const;

export function toastDuration(type: ToastType, undo = false): number | null {
  if (undo) {
    return TOAST_MS.undo;
  }
  return type === 'error' || type === 'offline' ? null : TOAST_MS.short;
}

type ToastState = {
  toasts: Toast[];
  show: (t: Omit<Toast, 'id' | 'duration'> & { duration?: number | null }) => number;
  dismiss: (id: number) => void;
};

let nextId = 1;

/** App-wide toast list; the Toaster in the root layout shows it */
export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: ({ duration, ...t }) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts, { ...t, id, duration: duration === undefined ? toastDuration(t.type) : duration }] }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
}));
