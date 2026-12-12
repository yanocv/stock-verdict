import { describe, expect, it } from 'vitest';
import { cn } from './utils';

describe('cn', () => {
  it('keeps a text colour next to a theme text size', () => {
    expect(cn('text-primary-foreground', 'text-body')).toBe('text-primary-foreground text-body');
  });

  it('still lets a later size or colour win', () => {
    expect(cn('text-body', 'text-note')).toBe('text-note');
    expect(cn('text-link', 'text-foreground')).toBe('text-foreground');
    expect(cn('h-control-m', 'h-auto')).toBe('h-auto');
  });
});
