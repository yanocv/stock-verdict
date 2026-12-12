import type { Metadata } from 'next';
import { PageShell } from '@/components/common/PageShell';
import { TrackRecordHeader } from '@/features/track-record/components/TrackRecordHeader';
import { TrackRecordView } from '@/features/track-record/components/TrackRecordView';

export const metadata: Metadata = { title: 'Track record vs TOPIX' };

/** TOPIX track record (CALCULATIONS §12); local only, see (member)/layout.tsx */
export default function TrackRecordPage() {
  return (
    <PageShell>
      <TrackRecordHeader />
      <TrackRecordView />
    </PageShell>
  );
}
