import { AlertTriangle, Info } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Card } from '@/components/ui/card';

const icon = () => <AlertTriangle className="inline size-3.5 align-[-2px] text-warning" aria-hidden />;

/** How to read the table (Figma 01, Screener · wide, side panel) */
export function HowToReadCard() {
  const t = useTranslations('common');
  return (
    <Card className="flex flex-col gap-2 p-5">
      <h2 className="flex items-center gap-2 text-subheading font-semibold">
        <Info className="size-4" aria-hidden />
        {t('scrHowTitle')}
      </h2>
      <p className="text-note text-muted-foreground">{t.rich('scrHowBody', { icon })}</p>
    </Card>
  );
}
