import { beforeEach, describe, expect, it } from 'vitest';
import { TOAST_MS, toastDuration, useToastStore } from './toastStore';

describe('toastDuration', () => {
  it('closes success and default after 4 s', () => {
    expect(toastDuration('success')).toBe(TOAST_MS.short);
    expect(toastDuration('default')).toBe(4000);
  });

  it('keeps errors and offline until closed', () => {
    expect(toastDuration('error')).toBeNull();
    expect(toastDuration('offline')).toBeNull();
  });

  it('shows Undo for 6 s', () => {
    expect(toastDuration('success', true)).toBe(6000);
  });
});

describe('useToastStore', () => {
  beforeEach(() => useToastStore.setState({ toasts: [] }));

  it('adds a toast with its duration and removes it again', () => {
    const id = useToastStore.getState().show({ type: 'error', message: 'Couldn’t save' });
    expect(useToastStore.getState().toasts).toEqual([{ id, type: 'error', message: 'Couldn’t save', duration: null }]);
    useToastStore.getState().dismiss(id);
    expect(useToastStore.getState().toasts).toEqual([]);
  });
});
