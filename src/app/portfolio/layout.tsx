import { notFound } from 'next/navigation';
import { LOCAL_FEATURES } from '@/lib/localFeatures';

/** Local only: 404 on the live site until accounts exist (docs/04-screen-transitions.md) */
export default function LocalOnlyLayout({ children }: { children: React.ReactNode }) {
  if (!LOCAL_FEATURES) {notFound();}
  return children;
}
