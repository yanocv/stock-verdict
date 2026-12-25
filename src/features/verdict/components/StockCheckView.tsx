'use client';

import { useTranslations } from 'next-intl';
import type { StockVerdictResponse } from '@/types';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RESULT_TABS } from '../constants';
import { AINarrativeCard } from './AINarrativeCard';
import { AnalystConsensusCard } from './AnalystConsensusCard';
import { CompanyDriversCard } from './CompanyDriversCard';
import { DCFSensitivityCard } from './DCFSensitivityCard';
import { DurabilityCard } from './DurabilityCard';
import { FinancialStatementsPanel } from './FinancialStatementsPanel';
import { HowItWorksPanel } from './HowItWorksPanel';
import { InvestorLensCard } from './InvestorLensCard';
import { KeyMetricsCard } from './KeyMetricsCard';
import { ValueMeasuresCard } from './ValueMeasuresCard';
import { KnownEventsCard } from './KnownEventsCard';
import { MacroCalendarPanel } from './MacroCalendarPanel';
import { NewsPanel } from './NewsPanel';
import { ReasonsCard } from './ReasonsCard';
import { ScoreBreakdown } from './ScoreBreakdown';
import { StockCheckLayout } from './StockCheckLayout';
import { StockHeaderCard } from './StockHeaderCard';
import { TechnicalSignalsCard } from './TechnicalSignalsCard';
import { VerdictExplanationPanel } from './VerdictExplanationPanel';
import { VerdictPanel } from './VerdictPanel';

interface StockCheckViewProps {
  data: StockVerdictResponse;
  /** "Your size" from the user's portfolio, on a BUY (5c step 2); null when not available */
  positionSize: PositionSize | null;
  /** Runs the whole check again (AI summary failed → Retry) */
  onRetry: () => void;
}

/**
 * Stock check (Figma 01, Stock check · wide): main column with the company,
 * price chart and tabs; the verdict panel on the right from 1,024 px (stays
 * in view while scrolling), on top below that.
 */
export function StockCheckView({ data, positionSize, onRetry }: StockCheckViewProps) {
  const t = useTranslations('common');
  const { overview, verdict, investorVerdicts, news, macroData, calendarData, financialHistory, analystConsensus, technicalIndicators, dcfAnalysis } = data;
  const currency = overview.currency;
  const price = data.decisionPrice.price;
  const hasNarrative = data.aiNarrative !== null || data.aiNarrativeFailed === true;

  return (
    <StockCheckLayout panel={<VerdictPanel data={data} positionSize={positionSize} />}>
      <StockHeaderCard data={data} />

      <Tabs defaultValue={RESULT_TABS[0].value} className="flex flex-col gap-4">
        <TabsList className="h-auto flex-wrap justify-start self-start">
          {RESULT_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>{t(tab.labelKey)}</TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="mt-0 flex flex-col gap-6">
          {/* Side by side only when there is an AI summary (or its error) to sit beside the reasons */}
          <div className={cn('grid grid-cols-1 gap-6', hasNarrative && 'xl:grid-cols-2')}>
            <AINarrativeCard narrative={data.aiNarrative} failed={data.aiNarrativeFailed === true} onRetry={onRetry} />
            <ReasonsCard reasons={verdict.reasons} />
          </div>
          {data.research && <KnownEventsCard research={data.research} />}
          {data.durability && <DurabilityCard durability={data.durability} />}
          {data.drivers && <CompanyDriversCard drivers={data.drivers} />}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[investorVerdicts.buffett, investorVerdicts.graham, investorVerdicts.lynch].map((v) => (
              <InvestorLensCard key={v.lens} verdict={v} currency={currency} />
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <AnalystConsensusCard consensus={analystConsensus} currency={currency} />
            <TechnicalSignalsCard indicators={technicalIndicators} currency={currency} />
          </div>

          <DCFSensitivityCard dcf={dcfAnalysis} currentPrice={price} currency={currency} />
        </TabsContent>

        <TabsContent value="why" className="mt-0 flex flex-col gap-6">
          <VerdictExplanationPanel verdict={verdict} investorVerdicts={investorVerdicts} currency={currency} />
          <Card className="p-5 md:p-6">
            <ScoreBreakdown scores={verdict.scores} />
          </Card>
        </TabsContent>

        <TabsContent value="financials" className="mt-0 flex flex-col gap-6">
          <KeyMetricsCard financials={data.financials} dataChecks={data.dataChecks} />
          {data.valueMeasures && <ValueMeasuresCard measures={data.valueMeasures} />}
          <FinancialStatementsPanel history={financialHistory} currency={currency} />
        </TabsContent>

        <TabsContent value="macro" className="mt-0 flex flex-col gap-6">
          <MacroCalendarPanel macroData={macroData} calendarData={calendarData} currency={currency} />
          {news.length > 0 && <NewsPanel articles={news} />}
        </TabsContent>

        <TabsContent value="how" className="mt-0">
          <HowItWorksPanel data={data} />
        </TabsContent>
      </Tabs>
    </StockCheckLayout>
  );
}
