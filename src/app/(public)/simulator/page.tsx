import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageShell } from '@/components/common/PageShell';
import { SimulatorHeader } from '@/features/simulator/components/SimulatorHeader';
import { SimulatorFromUrl } from '@/features/simulator/components/SimulatorFromUrl';

export const metadata: Metadata = { title: 'Trade simulator' };

/** Simulator (ENGINE_SPEC 5q, CALCULATIONS §11.3): no server data; the arithmetic runs in the browser from `src/lib` */
export default function SimulatorPage() {
  return (
    // Design simulator-wide: 48 px above the title, 56 px below
    <PageShell className="pt-7 pb-10 md:pt-12 md:pb-14">
      <SimulatorHeader />
      <Suspense>
        <SimulatorFromUrl />
      </Suspense>
    </PageShell>
  );
}
