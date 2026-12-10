/**
 * What moves this company (ENGINE_SPEC 5s, CALCULATIONS §7.1): the outside
 * factors that tend to raise or cut its profit, from a fixed table by Yahoo
 * industry, plus one company-specific check (debt). Display only: no score,
 * no verdict. Worded as risk factors to watch, never as advice (FIEA).
 */

/** Each factor is an event the news reports, phrased one way round: "the yen weakens", "Japanese rates rise". */
export type DriverFactor =
  | 'weakYen'
  | 'jpRatesUp'
  | 'usRatesUp'
  | 'oilUp'
  | 'materialsUp'
  | 'commoditiesUp'
  | 'chinaSlows'
  | 'globalCapexUp'
  | 'chipCycleUp'
  | 'jpConsumerUp'
  | 'inboundUp'
  | 'labourCostsUp'
  | 'stocksFall'
  | 'disasters'
  | 'drugPriceCuts'
  | 'overtimeCap'
  | 'priceRegulation'
  | 'tariffs'
  | 'tradeUp';

export interface CompanyDriver {
  factor: DriverFactor;
  /** Whether the event tends to raise ('helps') or cut ('hurts') profit */
  effect: 'helps' | 'hurts';
  /** i18n key of the one-line reason (drvWhy…) */
  why: string;
}

type Row = [DriverFactor, 'helps' | 'hurts', string];

interface Profile {
  id: string;
  /** Matched against Yahoo's industry first, then its sector */
  industry?: RegExp;
  sector?: RegExp;
  drivers: Row[];
}

/** Checked in order; the first match wins. Sources: standard sector sensitivities (BOJ / company reports); see CALCULATIONS §7.1. */
export const DRIVER_PROFILES: Profile[] = [
  { id: 'banks', industry: /^Banks/i, drivers: [
    ['jpRatesUp', 'helps', 'drvWhyBankMargin'],
    ['stocksFall', 'hurts', 'drvWhyCrossHoldings'],
    ['jpConsumerUp', 'helps', 'drvWhyCreditCosts'],
  ] },
  { id: 'insurers', industry: /^Insurance/i, drivers: [
    ['jpRatesUp', 'helps', 'drvWhyInsurerYield'],
    ['stocksFall', 'hurts', 'drvWhyCrossHoldings'],
    ['disasters', 'hurts', 'drvWhyDisasterClaims'],
  ] },
  { id: 'credit', industry: /Credit Services|Capital Markets|Financial Conglomerates|Asset Management/i, drivers: [
    ['jpRatesUp', 'hurts', 'drvWhyFundingCost'],
    ['stocksFall', 'hurts', 'drvWhyMarketFees'],
    ['jpConsumerUp', 'helps', 'drvWhyConsumerCredit'],
  ] },
  { id: 'realEstate', industry: /^Real Estate|REIT/i, drivers: [
    ['jpRatesUp', 'hurts', 'drvWhyPropertyRates'],
    ['inboundUp', 'helps', 'drvWhyHotelsOffices'],
    ['materialsUp', 'hurts', 'drvWhyBuildCosts'],
  ] },
  { id: 'construction', industry: /Engineering & Construction|Residential Construction|Building Products/i, drivers: [
    ['materialsUp', 'hurts', 'drvWhyBuildCosts'],
    ['labourCostsUp', 'hurts', 'drvWhyLabourShortage'],
    ['overtimeCap', 'hurts', 'drvWhyOvertimeCap'],
    ['jpRatesUp', 'hurts', 'drvWhyHousingDemand'],
    ['weakYen', 'hurts', 'drvWhyImportedMaterials'],
  ] },
  { id: 'railways', industry: /Railroads/i, drivers: [
    ['inboundUp', 'helps', 'drvWhyTravellers'],
    ['jpRatesUp', 'hurts', 'drvWhyDebtInterest'],
    ['oilUp', 'hurts', 'drvWhyPowerCosts'],
  ] },
  { id: 'airlines', industry: /Airlines|Airports/i, drivers: [
    ['oilUp', 'hurts', 'drvWhyJetFuel'],
    ['weakYen', 'hurts', 'drvWhyFuelInDollars'],
    ['inboundUp', 'helps', 'drvWhyTravellers'],
  ] },
  { id: 'shipping', industry: /Marine Shipping|Integrated Freight|Trucking/i, drivers: [
    ['tradeUp', 'helps', 'drvWhyFreightRates'],
    ['weakYen', 'helps', 'drvWhyDollarRevenue'],
    ['oilUp', 'hurts', 'drvWhyBunkerFuel'],
    ['overtimeCap', 'hurts', 'drvWhyDriverCap'],
  ] },
  { id: 'utilities', industry: /^Utilities/i, sector: /^Utilities$/i, drivers: [
    ['oilUp', 'hurts', 'drvWhyFuelCostLag'],
    ['weakYen', 'hurts', 'drvWhyImportedFuel'],
    ['jpRatesUp', 'hurts', 'drvWhyDebtInterest'],
    ['priceRegulation', 'hurts', 'drvWhyRegulatedTariffs'],
  ] },
  { id: 'traders', industry: /Conglomerates|Industrial Distribution/i, drivers: [
    ['commoditiesUp', 'helps', 'drvWhyResourceStakes'],
    ['weakYen', 'helps', 'drvWhyOverseasEarnings'],
    ['chinaSlows', 'hurts', 'drvWhyChinaCommodities'],
  ] },
  { id: 'energy', industry: /Oil & Gas/i, sector: /^Energy$/i, drivers: [
    ['oilUp', 'helps', 'drvWhyOilRevenue'],
    ['weakYen', 'helps', 'drvWhyDollarRevenue'],
  ] },
  { id: 'autos', industry: /^Auto (Manufacturers|Parts)/i, drivers: [
    ['weakYen', 'helps', 'drvWhyExports'],
    ['tariffs', 'hurts', 'drvWhyUsTariffs'],
    ['materialsUp', 'hurts', 'drvWhySteelCosts'],
    ['chinaSlows', 'hurts', 'drvWhyChinaSales'],
    ['usRatesUp', 'hurts', 'drvWhyCarLoans'],
  ] },
  { id: 'semis', industry: /^Semiconductor/i, drivers: [
    ['chipCycleUp', 'helps', 'drvWhyChipCycle'],
    ['weakYen', 'helps', 'drvWhyExports'],
    ['chinaSlows', 'hurts', 'drvWhyExportControls'],
  ] },
  { id: 'machinery', industry: /Specialty Industrial Machinery|Farm & Heavy|Tools & Accessories|Electrical Equipment|Aerospace|Metal Fabrication|Pollution/i, drivers: [
    ['globalCapexUp', 'helps', 'drvWhyCapexOrders'],
    ['weakYen', 'helps', 'drvWhyExports'],
    ['chinaSlows', 'hurts', 'drvWhyChinaSales'],
    ['materialsUp', 'hurts', 'drvWhySteelCosts'],
  ] },
  { id: 'electronics', industry: /Electronic Components|Consumer Electronics|Computer Hardware|Communication Equipment|Scientific & Technical Instruments|Electronic Gaming|Software|Information Technology/i, drivers: [
    ['weakYen', 'helps', 'drvWhyExports'],
    ['chinaSlows', 'hurts', 'drvWhyChinaSales'],
    ['globalCapexUp', 'helps', 'drvWhyCapexOrders'],
  ] },
  { id: 'materials', industry: /Chemicals|Steel|Aluminum|Copper|Metals|Paper|Glass|Rubber|Building Materials|Textile/i, sector: /^Basic Materials$/i, drivers: [
    ['chinaSlows', 'hurts', 'drvWhyChinaOversupply'],
    ['oilUp', 'hurts', 'drvWhyFeedstock'],
    ['weakYen', 'helps', 'drvWhyExports'],
  ] },
  { id: 'pharma', industry: /Drug Manufacturers|Biotechnology|Medical/i, sector: /^Healthcare$/i, drivers: [
    ['drugPriceCuts', 'hurts', 'drvWhyDrugPriceCuts'],
    ['weakYen', 'helps', 'drvWhyOverseasSales'],
  ] },
  { id: 'telecom', industry: /Telecom/i, sector: /^Communication Services$/i, drivers: [
    ['priceRegulation', 'hurts', 'drvWhyMobilePrices'],
    ['jpRatesUp', 'hurts', 'drvWhyDebtInterest'],
  ] },
  { id: 'retail', industry: /Retail|Department Stores|Discount Stores|Grocery|Home Improvement|Apparel|Luxury|Restaurants|Lodging|Leisure|Travel/i, drivers: [
    ['jpConsumerUp', 'helps', 'drvWhyShoppers'],
    ['inboundUp', 'helps', 'drvWhyTouristSpending'],
    ['weakYen', 'hurts', 'drvWhyImportedGoods'],
    ['labourCostsUp', 'hurts', 'drvWhyStaffCosts'],
  ] },
  { id: 'food', industry: /Food|Beverages|Tobacco|Household|Personal Products|Farm Products/i, sector: /^Consumer Defensive$/i, drivers: [
    ['materialsUp', 'hurts', 'drvWhyIngredients'],
    ['weakYen', 'hurts', 'drvWhyImportedGoods'],
    ['jpConsumerUp', 'helps', 'drvWhyShoppers'],
  ] },
];

export interface DriverInput {
  sector: string;
  industry: string;
  /** Debt ÷ equity (ratio, e.g. 1.2); null when unknown */
  debtToEquity: number | null;
}

/** Debt ÷ equity above this: rising rates are listed as a cost even when the industry row doesn't say so. */
export const HIGH_DEBT_TO_EQUITY = 1.0;

/** Banks, insurers and credit companies carry deposits and policy money, not ordinary debt. */
const FINANCIALS = new Set(['banks', 'insurers', 'credit']);

export function companyDrivers(input: DriverInput): { profile: string | null; drivers: CompanyDriver[] } {
  const profile =
    DRIVER_PROFILES.find((p) => p.industry?.test(input.industry)) ??
    DRIVER_PROFILES.find((p) => p.sector?.test(input.sector)) ??
    null;
  const drivers: CompanyDriver[] = (profile?.drivers ?? []).map(([factor, effect, why]) => ({ factor, effect, why }));
  const financial = profile !== null && FINANCIALS.has(profile.id);
  if (!financial && input.debtToEquity !== null && input.debtToEquity > HIGH_DEBT_TO_EQUITY && !drivers.some((d) => d.factor === 'jpRatesUp')) {
    drivers.push({ factor: 'jpRatesUp', effect: 'hurts', why: 'drvWhyHighDebt' });
  }
  return { profile: profile?.id ?? null, drivers };
}
