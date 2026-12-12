import type { Metadata } from 'next';
import { PageShell } from '@/components/common/PageShell';
import { PortfolioHeader } from '@/features/portfolio/components/PortfolioHeader';
import { PortfolioView } from '@/features/portfolio/components/PortfolioView';

export const metadata: Metadata = { title: 'Portfolio' };

/** Portfolio (ENGINE_SPEC 5b step 2, CALCULATIONS §11); local only, see (member)/layout.tsx */
export default function PortfolioPage() {
  return (
    <PageShell width="xl">
      <PortfolioHeader />
      <PortfolioView />
    </PageShell>
  );
}
