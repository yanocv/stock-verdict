import Link from 'next/link';
import type { ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** A link at the right of a section title; an external page opens in a new tab */
function SectionLink({ href, external, children }: { href: string; external?: boolean; children: ReactNode }) {
  const content = (
    <>
      {children}
      <ArrowRight aria-hidden />
    </>
  );
  return (
    <Button asChild variant="link" className="h-auto self-start px-0 font-semibold md:self-auto">
      {external
        ? <a href={href} target="_blank" rel="noopener noreferrer">{content}</a>
        : <Link href={href}>{content}</Link>}
    </Button>
  );
}

/** A Home section below the hero (Figma 01, Home · wide): title, lead, a link at the right, then the cards */
export function HomeSection({ id, title, lead, extra, link, children }: {
  id: string;
  title: string;
  lead: string;
  /** Shown after the lead, e.g. the saved-data badge */
  extra?: ReactNode;
  link: { href: string; label: string; external?: boolean };
  children: ReactNode;
}) {
  return (
    <section className="flex w-full flex-col gap-4" aria-labelledby={id}>
      <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between md:gap-6">
        <div className="flex flex-col gap-1.5">
          <h2 id={id} className="text-[22px] leading-[26px] font-bold tracking-[-0.01em]">{title}</h2>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className="text-body text-muted-foreground">{lead}</p>
            {extra}
          </div>
        </div>
        <SectionLink href={link.href} external={link.external}>{link.label}</SectionLink>
      </div>
      {children}
    </section>
  );
}
