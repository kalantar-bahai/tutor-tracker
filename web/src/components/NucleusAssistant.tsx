// Links into nucleus-assistant's own steps (#40), and what they leave behind here.
import { useTranslations } from 'next-intl';
import type { ShownCreate } from '@/lib/nucleusAssistant';
import { useText } from './useText';

/** "+ Add" at the right of a card's header, 44px high: a link into nucleus-assistant, a page load of its own. */
export function CardAddLink({ href, label, children }: { href: string; label: string; children: React.ReactNode }) {
  return (
    <a href={href} aria-label={label} className="flex min-h-11 items-center px-4 text-[13px] font-semibold text-[#2c5282]">
      {children}
    </a>
  );
}

/** "+ Add" for a new study circle, on nucleus-assistant. */
export function StartCircleLink({ href }: { href: string }) {
  const t = useTranslations('starts');
  return <CardAddLink href={href} label={t('addLabel')}>{t('add')}</CardAddLink>;
}

/** "+ Add" on "Who is participating now": the circle on nucleus-assistant, where people are added and taken off. */
export function ChangePeopleLink({ href }: { href: string }) {
  const t = useTranslations();
  return <CardAddLink href={href} label={t('circle.changePeople')}>{t('starts.add')}</CardAddLink>;
}

/**
 * Study circles asked for on nucleus-assistant and not made yet: plain rows that can't be opened, in its format
 * ("Book 1 · since Dec 20, 2026 · 1 participant · Ana"). A refused or failed one says so, in its words, and opens
 * nucleus-assistant at its place, where it is dismissed.
 */
export function CircleStartRows({ creates }: { creates: ShownCreate[] }) {
  const t = useTranslations('starts');
  const text = useText();
  const row = 'flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-[14px] last:border-b-0';
  return creates.map(c => {
    const lines = (
      <>
        <span className="text-[15px]">
          {[c.book, c.startDate && t('since', { date: text.date(c.startDate) }), t('participants', { count: c.participantCount }), c.tutorFirstNames.join(', ')]
            .filter(Boolean).join(' · ')}
        </span>
        {c.status !== 'waiting' && <span className="text-[13px] text-[#4a5568]">{t(c.status, { summary: c.summary })}</span>}
      </>
    );
    if (!c.href) return <div key={c.id} className={row}>{lines}</div>;
    return (
      <a key={c.id} href={c.href} className={`${row} relative pr-8`}>
        {lines}
        <span aria-hidden="true" className="absolute right-4 top-[14px] text-[#2c5282]">›</span>
      </a>
    );
  });
}
