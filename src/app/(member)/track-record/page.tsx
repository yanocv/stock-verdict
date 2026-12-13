import type { Metadata } from 'next';
import { PageShell } from '@/components/common/PageShell';
import { TrackRecordView } from '@/features/track-record/components/TrackRecordView';

export const metadata: Metadata = { title: 'Track record vs TOPIX' };

/** TOPIX track record (CALCULATIONS §12); local only, see (member)/layout.tsx */
export default function TrackRecordPage() {
  return (
    // Design track-record-wide: 48 px above the title, 56 px below
    <PageShell className="pt-7 pb-10 md:pt-12 md:pb-14">
      <TrackRecordView />
    </PageShell>
  );
}
