import type { Metadata } from 'next';
import { PageShell } from '@/components/common/PageShell';
import { LegalView } from '@/features/legal/components/LegalView';

export const metadata: Metadata = { title: 'Terms and privacy' };

/** Terms of use and privacy policy (#29), linked from the footer */
export default function LegalPage() {
  return (
    <PageShell className="pt-7 pb-10 md:pt-12 md:pb-14">
      <LegalView />
    </PageShell>
  );
}
