import type { Metadata } from 'next';
import { Suspense } from 'react';
import { PageShell } from '@/components/common/PageShell';
import { SimulatorHeader } from '@/features/simulator/components/SimulatorHeader';
import { SimulatorFromUrl } from '@/features/simulator/components/SimulatorFromUrl';

export const metadata: Metadata = { title: 'Trade simulator' };

/** Simulator (ENGINE_SPEC 5q, CALCULATIONS §11.3): no server data; the arithmetic runs in the browser from `src/lib` */
export default function SimulatorPage() {
  return (
    <PageShell width="md">
      <SimulatorHeader />
      <Suspense>
        <SimulatorFromUrl />
      </Suspense>
    </PageShell>
  );
}
