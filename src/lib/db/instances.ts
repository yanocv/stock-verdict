import { openVerdictLog, DEFAULT_DB_PATH, type VerdictLog } from './verdictLog';
import { openResearchStore, type ResearchStore } from './researchStore';
import { openPortfolioStore, type PortfolioStore } from './portfolioStore';
import { openTrackStore, type TrackStore } from './trackStore';
import { openEdinetStore, type EdinetStore } from './edinetStore';
import { openSecStore, type SecStore } from './secStore';

/**
 * Shared database handles for the API routes, opened on first use. Null when
 * the database can't be opened (e.g. a read-only host): the app then works
 * without logging or cached research instead of failing.
 */
let verdictLog: VerdictLog | null | undefined;
let researchStore: ResearchStore | null | undefined;
let portfolioStore: PortfolioStore | null | undefined;
let trackStore: TrackStore | null | undefined;
let edinetStore: EdinetStore | null | undefined;
let secStore: SecStore | null | undefined;

const dbPath = () => process.env.KABUCHECK_DB_PATH || DEFAULT_DB_PATH;

export function getVerdictLog(): VerdictLog | null {
  if (verdictLog === undefined) {
    try {
      verdictLog = process.env.VERDICT_LOG_ENABLED === 'false' ? null : openVerdictLog(dbPath());
    } catch (err) {
      console.error('[db] verdict log unavailable:', err);
      verdictLog = null;
    }
  }
  return verdictLog;
}

export function getResearchStore(): ResearchStore | null {
  if (researchStore === undefined) {
    try {
      researchStore = openResearchStore(dbPath());
    } catch (err) {
      console.error('[db] research store unavailable:', err);
      researchStore = null;
    }
  }
  return researchStore;
}

export function getPortfolioStore(): PortfolioStore | null {
  if (portfolioStore === undefined) {
    try {
      portfolioStore = openPortfolioStore(dbPath());
    } catch (err) {
      console.error('[db] portfolio store unavailable:', err);
      portfolioStore = null;
    }
  }
  return portfolioStore;
}

export function getTrackStore(): TrackStore | null {
  if (trackStore === undefined) {
    try {
      trackStore = openTrackStore(dbPath());
    } catch (err) {
      console.error('[db] track store unavailable:', err);
      trackStore = null;
    }
  }
  return trackStore;
}

/** Saved EDINET filings (read only by the analysis: official figures replace Yahoo's, CALCULATIONS §2.3.1) */
export function getEdinetStore(): EdinetStore | null {
  if (edinetStore === undefined) {
    try {
      edinetStore = process.env.EDINET_CORRECTIONS === 'false' ? null : openEdinetStore(dbPath());
    } catch (err) {
      console.error('[db] EDINET store unavailable:', err);
      edinetStore = null;
    }
  }
  return edinetStore;
}

/** Cached SEC figures for US stocks (CALCULATIONS §2.4); off with EDINET_CORRECTIONS=false like the Japanese ones */
export function getSecStore(): SecStore | null {
  if (secStore === undefined) {
    try {
      secStore = process.env.EDINET_CORRECTIONS === 'false' || process.env.SEC_CORRECTIONS === 'false' ? null : openSecStore(dbPath());
    } catch (err) {
      console.error('[db] SEC store unavailable:', err);
      secStore = null;
    }
  }
  return secStore;
}
