import { useQuery } from '@tanstack/react-query';
import type { TrackRecord } from '@/lib/track/trackRecord';

/** The TOPIX track record, judged on the server with live prices (local only). */
export function useTrackRecord() {
  return useQuery({
    queryKey: ['track-record'],
    staleTime: 10 * 60 * 1000,
    queryFn: async (): Promise<TrackRecord> => {
      const res = await fetch('/api/track-record');
      const data = (await res.json().catch(() => ({}))) as TrackRecord & { error?: string };
      if (!res.ok) {throw new Error(data.error ?? `Request failed (${res.status})`);}
      return data;
    },
  });
}
