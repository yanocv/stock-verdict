import { Suspense } from 'react';
import { PageShell } from '@/components/common/PageShell';
import { HomeHeader } from '@/features/stock/components/HomeHeader';
import { StockCheck } from '@/features/stock/components/StockCheck';

/** Home: search a ticker, see the market and the verdict (Home and Stock check in docs/04-screen-transitions.md) */
export default function HomePage() {
  return (
    // Figma 01 Home: 56 px above the title on desktop, 28 px on phones
    <PageShell className="gap-3 pt-7 md:gap-5 md:pt-14">
      <HomeHeader />
      {/* useSearchParams needs a Suspense boundary when the page is prerendered */}
      <Suspense>
        <StockCheck />
      </Suspense>
    </PageShell>
  );
}
