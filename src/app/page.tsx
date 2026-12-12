'use client';

import { Suspense, useState, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useLangStore } from '@/state/langStore';
import { useStock } from '@/features/stock/hooks/useStock';
import { usePositionSize } from '@/features/portfolio/hooks/usePositionSize';
import { StockSearchBar } from '@/features/stock/components/StockSearchBar';
import { VerdictResultPanel } from '@/features/verdict/components/VerdictResultPanel';
import { MarketDashboard } from '@/features/market/components/MarketDashboard';
import { Loader2, AlertCircle, ScanLine, Briefcase, LineChart, Calculator } from 'lucide-react';
import Link from 'next/link';
import { LOCAL_FEATURES } from '@/lib/localFeatures';

// useSearchParams needs a Suspense boundary when the page is prerendered
export default function HomePage() {
  return (
    <Suspense>
      <Home />
    </Suspense>
  );
}

function Home() {
  const t = useTranslations('common');
  const { locale, setLocale } = useLangStore();
  // Opened from the screener as /?ticker=XXXX: that stock, until the user searches another
  const urlTicker = useSearchParams().get('ticker')?.toUpperCase() ?? '';
  const [searched, setSearched] = useState('');
  const ticker = searched || urlTicker;
  const submitted = ticker !== '';

  const { data, isLoading, isError, error } = useStock(ticker, submitted);
  // "Your size" on a BUY, from the user's portfolio (5c step 2; local only)
  const sizeFor = data?.verdict.recommendation === 'BUY'
    ? { ticker: data.overview.ticker, price: data.overview.currentPrice, currency: data.overview.currency, falling: data.verdict.fallingKnife === true }
    : null;
  const { data: positionSize } = usePositionSize(sizeFor);

  const handleSearch = useCallback((newTicker: string) => {
    setSearched(newTicker);
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center p-6 sm:p-8 gap-8">
      {/* ── Header ── */}
      <header className="flex flex-col items-center gap-3 text-center w-full max-w-lg pt-8">
        <div className="flex items-center gap-2">
          <Badge variant="buy">{t('recommendationBuy')}</Badge>
          <Badge variant="wait">{t('recommendationWait')}</Badge>
          <Badge variant="avoid">{t('recommendationAvoid')}</Badge>
        </div>
        <h1 className="text-4xl font-bold tracking-tight">{t('appTitle')}</h1>
        <p className="text-muted-foreground text-base">{t('appSubtitle')}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <Link
            href="/screener"
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          >
            <ScanLine className="w-3.5 h-3.5" />
            {t('screenerLink')}
          </Link>
          {LOCAL_FEATURES && (
            <Link
              href="/portfolio"
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <Briefcase className="w-3.5 h-3.5" />
              {t('portfolioLink')}
            </Link>
          )}
          {LOCAL_FEATURES && (
            <Link
              href="/track-record"
              className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <LineChart className="w-3.5 h-3.5" />
              {t('trackRecordLink')}
            </Link>
          )}
          <Link
            href="/simulator"
            className="flex items-center gap-1.5 text-sm px-3 py-1.5 rounded-full border border-border hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          >
            <Calculator className="w-3.5 h-3.5" />
            {t('simulatorLink')}
          </Link>
        </div>
      </header>

      {/* ── Search Bar ── */}
      <div className="w-full max-w-lg">
        <StockSearchBar onSearch={handleSearch} isLoading={isLoading} />
      </div>

      {/* ── Language Switcher ── */}
      <div className="flex gap-2">
        {(['en', 'ja', 'pt'] as const).map((lang) => (
          <Button
            key={lang}
            variant={locale === lang ? 'default' : 'outline'}
            size="sm"
            onClick={() => setLocale(lang)}
          >
            {lang.toUpperCase()}
          </Button>
        ))}
      </div>

      {/* ── Market Dashboard ── */}
      {!submitted && <MarketDashboard />}

      {/* ── Loading State ── */}
      {isLoading && (
        <div className="flex flex-col items-center gap-3 py-12 text-muted-foreground">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-sm">
            {t('analyzing', { ticker: ticker.toUpperCase() })}
          </p>
          <p className="text-xs">{t('analyzingSubtitle')}</p>
        </div>
      )}

      {/* ── Error State ── */}
      {isError && !isLoading && (
        <div className="flex items-start gap-3 p-4 rounded-lg border border-red-200 bg-red-50 text-red-800 w-full max-w-lg">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-sm">{t('errorTitle')}</p>
            <p className="text-sm mt-1">
              {error?.message || t('errorFallback')}
            </p>
          </div>
        </div>
      )}

      {/* ── Results ── */}
      {data && !isLoading && (
        <VerdictResultPanel data={data} positionSize={positionSize ?? null} />
      )}

      {/* ── Empty State (before any search) ── */}
      {!submitted && !isLoading && (
        <div className="text-center text-muted-foreground text-sm py-8 space-y-2">
          <p>{t('emptyState')}</p>
          <p className="text-xs">{t('emptyStateHint')}</p>
        </div>
      )}
    </div>
  );
}