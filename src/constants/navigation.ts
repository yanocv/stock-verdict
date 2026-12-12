import { EXTERNAL_LINKS, ROUTES } from './routes';

export type NavItem = {
  href: string;
  labelKey: string;
  /** Opens the docs site in a new tab */
  external?: boolean;
  /** Hidden on the live site until accounts exist (CALCULATIONS §1.2) */
  localOnly?: boolean;
};

/**
 * Header links, logged out (Figma part "Header"): Screener, How it works,
 * Track record, Simulator. Portfolio is local only until member pages exist.
 */
export const NAV_ITEMS: NavItem[] = [
  { href: ROUTES.SCREENER, labelKey: 'navScreener' },
  { href: EXTERNAL_LINKS.HOW_IT_WORKS, labelKey: 'navHowItWorks', external: true },
  { href: ROUTES.TRACK_RECORD, labelKey: 'navTrackRecord', localOnly: true },
  { href: ROUTES.SIMULATOR, labelKey: 'navSimulator' },
  { href: ROUTES.PORTFOLIO, labelKey: 'navPortfolio', localOnly: true },
];
