import { resolveSectorKey } from './industries';
import { INDUSTRY_OVERRIDES } from './industryOverrides';

/**
 * Short industry names for the screener (#39), grouped from Yahoo's ~70 industries
 * in the Nikkei 225, close to the Tokyo Stock Exchange's 33 sectors. Display only:
 * the verdict and the sector benchmarks use their own keys (industries.ts).
 */
export const INDUSTRY_NAME_IDS = [
  'autos', 'airlines', 'railways', 'shipping', 'logistics', 'banks', 'securities', 'insurance', 'otherFinance',
  'realEstate', 'construction', 'buildingMaterials', 'machinery', 'electronics', 'semiconductors', 'itServices',
  'telecom', 'internet', 'media', 'gamesLeisure', 'retail', 'foods', 'household', 'pharma', 'medical', 'chemicals',
  'textiles', 'paper', 'steel', 'metals', 'oilGas', 'utilities', 'trading', 'conglomerates', 'services',
] as const;

export type IndustryNameId = (typeof INDUSTRY_NAME_IDS)[number];

/** Yahoo industry → short name; the first match wins */
const SHORT_INDUSTRY_ALIASES: ReadonlyArray<readonly [RegExp, IndustryNameId]> = [
  [/^Auto (Manufacturers|Parts)/i, 'autos'],
  [/^Airlines/i, 'airlines'],
  [/^Railroads/i, 'railways'],
  [/^Marine Shipping/i, 'shipping'],
  [/^Trucking|Integrated Freight/i, 'logistics'],
  [/^Banks/i, 'banks'],
  [/^Capital Markets|Stock Exchanges/i, 'securities'],
  [/^Insurance/i, 'insurance'],
  [/^Credit Services|Financial Conglomerates/i, 'otherFinance'],
  [/^Real Estate/i, 'realEstate'],
  [/Construction$/i, 'construction'],
  [/^Building (Materials|Products)/i, 'buildingMaterials'],
  [/Machinery|^Tools & Accessories|Pollution & Treatment/i, 'machinery'],
  [/^Semiconductor/i, 'semiconductors'],
  [/Electronic Components|Consumer Electronics|Electrical Equipment|Computer Hardware|Business Equipment|Scientific & Technical Instruments/i, 'electronics'],
  [/Information Technology Services|^Software/i, 'itServices'],
  [/^Telecom/i, 'telecom'],
  [/^Internet|Health Information Services/i, 'internet'],
  [/^Advertising|^Entertainment/i, 'media'],
  [/Electronic Gaming|^Leisure/i, 'gamesLeisure'],
  [/Retail|Department Stores|Discount Stores|Grocery Stores|Furnishings/i, 'retail'],
  [/Packaged Foods|^Beverages|^Tobacco|Food Distribution|Confectioners|Farm Products/i, 'foods'],
  [/Household & Personal/i, 'household'],
  [/^Drug Manufacturers|^Biotechnology/i, 'pharma'],
  [/^Medical (Devices|Instruments)/i, 'medical'],
  [/Chemicals$/i, 'chemicals'],
  [/^Textile/i, 'textiles'],
  [/^Paper/i, 'paper'],
  [/^Steel/i, 'steel'],
  [/Metals & Mining|^Copper|^Aluminum/i, 'metals'],
  [/^Oil & Gas/i, 'oilGas'],
  [/^Utilities/i, 'utilities'],
  [/^Conglomerates/i, 'conglomerates'],
  [/Consulting Services|Security & Protection|Staffing/i, 'services'],
];

const TABLE: Readonly<Record<IndustryNameId, true>> = Object.fromEntries(INDUSTRY_NAME_IDS.map((id) => [id, true])) as Record<IndustryNameId, true>;

/**
 * The short industry name for a stock: a ticker override first (industryOverrides.ts, #50),
 * else resolveSectorKey with the aliases above. Undefined when nothing matches (the screener
 * then shows Yahoo's sector).
 */
export function industryNameId(sector: string, industry: string | undefined, ticker?: string): IndustryNameId | undefined {
  const override = ticker !== undefined ? INDUSTRY_OVERRIDES[ticker] : undefined;
  if (override) {
    return override.id;
  }
  return resolveSectorKey(sector, industry ?? '', TABLE, SHORT_INDUSTRY_ALIASES) as IndustryNameId | undefined;
}
