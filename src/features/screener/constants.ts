import type { VerdictRecommendation } from '@/types';

/** The three verdicts, in screen order */
export const VERDICTS: VerdictRecommendation[] = ['BUY', 'WAIT', 'AVOID'];

/** Value of the sector menu that means every sector (Radix Select can't use an empty value) */
export const ALL_SECTORS = '__all__';

/** Skeleton rows under the table while a scan is still running */
export const SKELETON_ROWS = 3;

/** Rows per page of the table */
export const PAGE_SIZE = 25;
