import Image from 'next/image';
import Link from 'next/link';
import { BRAND } from '@/constants/brand';
import { ROUTES } from '@/constants/routes';

/** Figma part "Logo": 株 seal with the green check, then Kabu + Check; links to Home */
export function Logo({ label }: { label: string }) {
  return (
    <Link href={ROUTES.HOME} aria-label={label} className="flex shrink-0 items-center gap-2 rounded-md">
      {/* Same mark as the favicon (app/icon.svg) */}
      <Image src="/icon.svg" alt="" width={28} height={28} unoptimized priority />
      <span className="text-heading">
        <span className="text-foreground">{BRAND.FIRST}</span>
        <span className="text-link">{BRAND.SECOND}</span>
      </span>
    </Link>
  );
}
