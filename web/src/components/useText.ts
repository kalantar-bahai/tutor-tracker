import { useFormatter, useTranslations } from 'next-intl';
import { byUnit } from '@/lib/sections';
import type { SectionRef } from '@/lib/clusterNotebook/types';

/** Text used on several screens: dates, places and lists of sections. */
export function useText() {
  const t = useTranslations('text');
  const format = useFormatter();
  return {
    // Calendar days: formatted in UTC so that no time zone moves them.
    day: (date: string) => format.dateTime(new Date(`${date}T00:00:00Z`), {
      weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }),
    place: (name: string | null) => name ?? t('noPlace'),
    sections: (sections: SectionRef[]) => (sections.length === 0 ? t('noSections')
      : byUnit(sections).map(u => t('unitSections', { unit: u.unit, count: u.count, sections: u.ranges })).join('; ')),
  };
}
