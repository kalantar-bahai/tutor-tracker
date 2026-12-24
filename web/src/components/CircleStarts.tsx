// Starting a study circle (#40, #42): "+ Add" on a card, and the starts SRP doesn't show yet.
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { CircleCreate } from '@/lib/clusterNotebook/types';
import DismissStart from './DismissStart';
import { useText } from './useText';

/** "+ Add" at the right of a card's header, 44px high. */
export function CardAddLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <Link href={href} aria-label={label} className="flex min-h-11 items-center px-4 text-[13px] font-semibold text-[#2c5282]">
      {children}
    </Link>
  );
}

/** "+ Add" for a new study circle: the activity screens' steps, on this app's page. */
export function StartCircleLink({ href }: { href: string }) {
  const t = useTranslations('starts');
  return <CardAddLink href={href} label={t('addLabel')}>{t('add')}</CardAddLink>;
}

/**
 * Study circles asked for and not made yet: plain rows that can't be opened, in the activity screens' format
 * ("Book 1 · since Dec 20, 2026 · 1 participant · Ana"). A refused or failed one says so, in their words, with Dismiss.
 */
export function CircleStartRows({ creates }: { creates: CircleCreate[] }) {
  const t = useTranslations('starts');
  const text = useText();
  return creates.map(c => (
    <div key={c.id} className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-[14px] last:border-b-0">
      <span className="text-[15px]">
        {[c.book, c.startDate && t('since', { date: text.date(c.startDate) }), t('participants', { count: c.participantCount }), c.tutorFirstNames.join(', ')]
          .filter(Boolean).join(' · ')}
      </span>
      {c.status !== 'waiting' && (
        <>
          <span id={`start-${c.id}`} className="text-[13px] text-[#4a5568]">{t(c.status, { summary: c.summary })}</span>
          <DismissStart id={c.id} describedBy={`start-${c.id}`} />
        </>
      )}
    </div>
  ));
}
