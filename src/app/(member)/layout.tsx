import { notFound } from 'next/navigation';
import { LOCAL_FEATURES } from '@/lib/localFeatures';

/**
 * Member area: pages for logged-in users (docs/04-screen-transitions.md).
 * No accounts yet, so local only: on the live site every page here shows app/not-found.tsx.
 */
export default function MemberLayout({ children }: { children: React.ReactNode }) {
  if (!LOCAL_FEATURES) {notFound();}
  return children;
}
