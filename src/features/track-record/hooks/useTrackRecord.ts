import { useQuery } from '@tanstack/react-query';
import type { TrackRecord } from '@/lib/track/trackRecord';
import { readJson } from '@/utils/apiError';

/** The TOPIX track record, judged on the server with live prices (local only). */
export function useTrackRecord() {
  return useQuery({
    queryKey: ['track-record'],
    staleTime: 10 * 60 * 1000,
    // A refusal throws ApiError with the server's code; the page translates it
    queryFn: async (): Promise<TrackRecord> => readJson<TrackRecord>(await fetch('/api/track-record')),
  });
}
