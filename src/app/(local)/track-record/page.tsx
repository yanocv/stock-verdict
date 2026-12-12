import { PageShell } from '@/components/common/PageShell';
import { TrackRecordHeader } from '@/features/track-record/components/TrackRecordHeader';
import { TrackRecordView } from '@/features/track-record/components/TrackRecordView';

/** TOPIX track record (CALCULATIONS §12); local only, see (local)/layout.tsx */
export default function TrackRecordPage() {
  return (
    <PageShell>
      <TrackRecordHeader />
      <TrackRecordView />
    </PageShell>
  );
}
