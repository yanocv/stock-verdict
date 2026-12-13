import type { Metadata } from 'next';
import { PageShell } from '@/components/common/PageShell';
import { HowItWorksView } from '@/features/how-it-works/components/HowItWorksView';
import { readSavedStock } from '@/lib/demo/savedData';
import { buildWorkedExample, explainedRules } from '@/lib/explain/workedExample';

export const metadata: Metadata = { title: 'How it works' };

/** The stock worked through on every step: its saved check (data/demo/, CALCULATIONS §1.2) */
const EXAMPLE_TICKER = '7011.T';

/** How a verdict is made, step by step, on a real saved check (#26) */
export default async function HowItWorksPage() {
  const saved = await readSavedStock(EXAMPLE_TICKER);
  return (
    <PageShell className="pt-7 pb-10 md:pt-12 md:pb-14">
      <HowItWorksView example={saved ? buildWorkedExample(saved.analysis) : null} rules={explainedRules()} />
    </PageShell>
  );
}
