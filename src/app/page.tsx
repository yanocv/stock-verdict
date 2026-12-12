import { Suspense } from 'react';
import { HomeHeader } from '@/features/stock/components/HomeHeader';
import { StockCheck } from '@/features/stock/components/StockCheck';

/** Home: search a ticker, see the verdict (Home and Stock check in docs/04-screen-transitions.md) */
export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col items-center p-6 sm:p-8 gap-8">
      <HomeHeader />
      {/* useSearchParams needs a Suspense boundary when the page is prerendered */}
      <Suspense>
        <StockCheck />
      </Suspense>
    </div>
  );
}
