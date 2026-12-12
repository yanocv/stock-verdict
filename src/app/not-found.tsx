import type { Metadata } from 'next';
import { NotFoundScreen } from '@/components/common/NotFoundScreen';

export const metadata: Metadata = { title: 'Page not found' };

/**
 * Unknown URLs and every notFound() call, including the member pages on the live site.
 * At the root, not inside a group: most visitors aren't logged in.
 */
export default function NotFound() {
  return <NotFoundScreen />;
}
