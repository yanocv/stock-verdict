import { PageShell } from '@/components/common/PageShell';
import { PortfolioHeader } from '@/features/portfolio/components/PortfolioHeader';
import { PortfolioView } from '@/features/portfolio/components/PortfolioView';

/** Portfolio (ENGINE_SPEC 5b step 2, CALCULATIONS §11); local only, see (local)/layout.tsx */
export default function PortfolioPage() {
  return (
    <PageShell width="xl">
      <PortfolioHeader />
      <PortfolioView />
    </PageShell>
  );
}
