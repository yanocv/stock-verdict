'use client';

import { useTranslations } from 'next-intl';
import { BarChart3 } from 'lucide-react';
import type { StockVerdictResponse } from '@/types';
import type { PositionSize } from '@/lib/portfolio/positionSize';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
import { KnownEventsCard } from './KnownEventsCard';
import { MacroCalendarPanel } from './MacroCalendarPanel';
import { NewsPanel } from './NewsPanel';
import { PriceChart } from './PriceChart';
import { ReasonsCard } from './ReasonsCard';
import { ScoreBreakdown } from './ScoreBreakdown';
import { TechnicalSignalsCard } from './TechnicalSignalsCard';
import { VerdictExplanationPanel } from './VerdictExplanationPanel';
import { VerdictHero } from './VerdictHero';

interface VerdictResultPanelProps {
  data: StockVerdictResponse;
  /** "Your size" from the user's portfolio, on a BUY (5c step 2); null when not available */
  positionSize?: PositionSize | null;
}

export function VerdictResultPanel({ data, positionSize = null }: VerdictResultPanelProps) {
  const t = useTranslations('common');
  const { overview, verdict, investorVerdicts, news, macroData, calendarData, financialHistory, priceHistory, analystConsensus, technicalIndicators, dcfAnalysis } = data;
  const currency = overview.currency;
  const price = overview.currentPrice;

  return (
    <div className="w-full max-w-4xl mx-auto space-y-6">
      <VerdictHero data={data} positionSize={positionSize} />

      <Tabs defaultValue={RESULT_TABS[0].value}>
        <TabsList className="flex-wrap h-auto gap-1">
          {RESULT_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>{t(tab.labelKey)}</TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="overview" className="space-y-6 mt-4">
          {data.aiNarrative && <AINarrativeCard narrative={data.aiNarrative} />}
          {data.research && <KnownEventsCard research={data.research} />}
          {data.durability && <DurabilityCard durability={data.durability} />}
          {data.drivers && <CompanyDriversCard drivers={data.drivers} />}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <ReasonsCard reasons={verdict.reasons} />
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-1">
                  <BarChart3 className="h-4 w-4" /> {t('scoreBreakdown')}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ScoreBreakdown scores={verdict.scores} />
              </CardContent>
            </Card>
          </div>

          <KeyMetricsCard financials={data.financials} dataChecks={data.dataChecks} />

          <section>
            <h2 className="text-lg font-semibold mb-3">{t('investorLenses')}</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {([investorVerdicts.buffett, investorVerdicts.graham, investorVerdicts.lynch]).map((v) => (
                <InvestorLensCard key={v.lens} verdict={v} />
              ))}
            </div>
          </section>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <AnalystConsensusCard consensus={analystConsensus} currentPrice={price} currency={currency} />
            <TechnicalSignalsCard indicators={technicalIndicators} currentPrice={price} currency={currency} />
          </div>

          <DCFSensitivityCard dcf={dcfAnalysis} currentPrice={price} currency={currency} />
        </TabsContent>

        <TabsContent value="why" className="mt-4">
          <VerdictExplanationPanel verdict={verdict} investorVerdicts={investorVerdicts} />
        </TabsContent>

        <TabsContent value="chart" className="mt-4">
          <PriceChart data={priceHistory} currency={currency} ticker={overview.ticker} />
        </TabsContent>

        <TabsContent value="financials" className="mt-4">
          <FinancialStatementsPanel history={financialHistory} currency={currency} />
        </TabsContent>

        <TabsContent value="macro" className="space-y-6 mt-4">
          <MacroCalendarPanel macroData={macroData} calendarData={calendarData} currency={currency} />
          {news.length > 0 && <NewsPanel articles={news} />}
        </TabsContent>

        <TabsContent value="how" className="mt-4">
          <HowItWorksPanel />
        </TabsContent>
      </Tabs>
    </div>
  );
}
