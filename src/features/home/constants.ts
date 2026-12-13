import { FileText, Flag, Globe, ScanLine, Search, ShieldCheck } from 'lucide-react';

/** Three trust points under the Home search (Figma 01, Home · wide) */
export const TRUST_POINTS = [
  { icon: ShieldCheck, key: 'homeTrustFilings' },
  { icon: ScanLine, key: 'homeTrustScan' },
  { icon: Globe, key: 'homeTrustLanguages' },
] as const;

/** "How a verdict is made": four steps, icon and message keys */
export const VERDICT_STEPS = [
  { icon: Search, titleKey: 'homeStep1Title', bodyKey: 'homeStep1Body' },
  { icon: FileText, titleKey: 'homeStep2Title', bodyKey: 'homeStep2Body' },
  { icon: ScanLine, titleKey: 'homeStep3Title', bodyKey: 'homeStep3Body' },
  { icon: Flag, titleKey: 'homeStep4Title', bodyKey: 'homeStep4Body' },
] as const;
