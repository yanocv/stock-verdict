/**
 * Terms of use and privacy policy (#29). The wording lives in the message files
 * (legalT* / legalP*); this list sets the order and the anchors. Change the date
 * whenever the wording changes, so readers see which version applies.
 */
export const LEGAL_EFFECTIVE_DATE = '2026-12-25';

export type LegalSection = { id: string; titleKey: string; bodyKey: string; link?: 'issues' };
export type LegalPart = { id: 'terms' | 'privacy'; titleKey: string; sections: readonly LegalSection[] };

const sections = (prefix: string, count: number, links: Record<number, 'issues'> = {}): LegalSection[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `${prefix.toLowerCase()}-${i + 1}`,
    titleKey: `legal${prefix}${i + 1}Title`,
    bodyKey: `legal${prefix}${i + 1}Body`,
    ...(links[i + 1] ? { link: links[i + 1] } : {}),
  }));

export const LEGAL_PARTS: readonly LegalPart[] = [
  { id: 'terms', titleKey: 'legalTermsTitle', sections: sections('T', 8) },
  { id: 'privacy', titleKey: 'legalPrivacyTitle', sections: sections('P', 7, { 6: 'issues' }) },
];
