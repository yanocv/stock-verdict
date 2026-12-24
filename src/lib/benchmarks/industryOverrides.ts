import type { IndustryNameId } from './industryNames';

/**
 * Stocks Yahoo groups oddly (#50): ticker → short industry name, each from its
 * Tokyo Stock Exchange 33-sector classification (業種). Display only: the screener's
 * name and filter; the verdict and the sector benchmarks never read this list.
 * DNP and Toppan stay Conglomerates (printing, packaging, electronics and more).
 */
export const INDUSTRY_OVERRIDES: Readonly<Record<string, { id: IndustryNameId; reason: string }>> = {
  '2432.T': { id: 'internet', reason: 'DeNA: games, apps and sports teams; TSE サービス業 (Yahoo: Conglomerates)' },
  '3401.T': { id: 'textiles', reason: 'Teijin: fibres and composites; TSE 繊維製品' },
  '3407.T': { id: 'chemicals', reason: 'Asahi Kasei: chemicals, homes and health care; TSE 化学' },
  '4901.T': { id: 'chemicals', reason: 'Fujifilm: materials, health care, imaging; TSE 化学' },
  '5201.T': { id: 'buildingMaterials', reason: 'AGC: glass; TSE ガラス・土石製品' },
  '5706.T': { id: 'metals', reason: 'Mitsui Kinzoku: zinc, copper foil; TSE 非鉄金属' },
  '5803.T': { id: 'metals', reason: 'Fujikura: cables and optical fibre; TSE 非鉄金属' },
  '6501.T': { id: 'electronics', reason: 'Hitachi: IT, power grids, industrial systems; TSE 電気機器' },
  '6971.T': { id: 'electronics', reason: 'Kyocera: components and devices; TSE 電気機器' },
  '7012.T': { id: 'machinery', reason: 'Kawasaki Heavy: aerospace, ships, robots, motorcycles; heavy machinery like MHI' },
  '9005.T': { id: 'railways', reason: 'Tokyu Corp: railways first, then property and stores; TSE 陸運業 (Yahoo: Department Stores)' },
  '9008.T': { id: 'railways', reason: 'Keio: railways; TSE 陸運業' },
  '2768.T': { id: 'trading', reason: 'Sojitz: trading house (総合商社); TSE 卸売業' },
  '8001.T': { id: 'trading', reason: 'Itochu: trading house (総合商社); TSE 卸売業' },
  '8002.T': { id: 'trading', reason: 'Marubeni: trading house (総合商社); TSE 卸売業' },
  '8015.T': { id: 'trading', reason: 'Toyota Tsusho: trading house (総合商社); TSE 卸売業' },
  '8031.T': { id: 'trading', reason: 'Mitsui & Co: trading house (総合商社); TSE 卸売業' },
  '8053.T': { id: 'trading', reason: 'Sumitomo Corp: trading house (総合商社); TSE 卸売業' },
  '8058.T': { id: 'trading', reason: 'Mitsubishi Corp: trading house (総合商社); TSE 卸売業' },
};
