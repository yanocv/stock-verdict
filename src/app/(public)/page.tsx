import { Suspense } from 'react';
import { PageShell } from '@/components/common/PageShell';
import { HomeView, HomeViewWithUrl, type HomeViewProps } from '@/features/home/components/HomeView';
import { scanHighlights } from '@/features/home/utils';
import { readSavedScan } from '@/lib/demo/savedData';

/** Home: search a ticker, see the markets, the latest scan and how a verdict is made (04 Screen Transitions, Home) */
export default async function HomePage() {
  const scan = await readSavedScan();
  const props: HomeViewProps = { highlights: scanHighlights(scan?.results ?? []), takenAt: scan?.takenAt ?? null };
  return (
    // Figma 01, Home · wide: 48 px above the hero, 56 px below the last section
    <PageShell className="pt-7 pb-10 md:pt-12 md:pb-14">
      {/* useSearchParams needs a Suspense boundary; the fallback is the same page without ?ticker= */}
      <Suspense fallback={<HomeView {...props} />}>
        <HomeViewWithUrl {...props} />
      </Suspense>
    </PageShell>
  );
}
