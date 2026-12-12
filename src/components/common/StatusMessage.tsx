import { Loader2 } from 'lucide-react';

/** Small spinner while a page's data loads */
export function LoadingSpinner() {
  return <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />;
}

/** One-line error under a control or at the top of a page */
export function ErrorText({ children }: { children: React.ReactNode }) {
  return <p className="text-sm text-destructive">{children}</p>;
}
