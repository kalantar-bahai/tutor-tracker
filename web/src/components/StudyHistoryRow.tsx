'use client';

import { ActivityRecordRow, type ActivityLine } from '@kalantar-bahai/activity-ui';
import type { Route } from 'next';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import SectionCell from './SectionCell';

export type CircleCell = { id: string; href: string; unitNumber: number; number: number; studied: boolean; tutored: boolean };

/**
 * One row of a book's history (#87): activity-ui's row, which opens to the sections that row counts, in the Sections
 * card's squares and numbers (#109), and a link to the circle when they can see it.
 */
export default function StudyHistoryRow({ line, count, note, done, circleHref, circleTitle, cells }: {
  line: ActivityLine; count?: string; note?: string; done?: boolean; circleHref?: string; circleTitle?: string; cells: CircleCell[];
}) {
  const t = useTranslations('study');
  const [open, setOpen] = useState(false);
  const opens = cells.length > 0 || Boolean(circleHref);
  const units = [...new Set(cells.map(c => c.unitNumber))].map(number => ({ number, cells: cells.filter(c => c.unitNumber === number) }));
  return (
    <>
      <ActivityRecordRow line={line} count={count} note={note} done={done} onOpen={opens ? () => setOpen(o => !o) : undefined} expanded={opens ? open : undefined} />
      {open && (
        <div className="flex flex-col gap-2 pb-2 pl-6 pt-1">
          {units.map(u => (
            <div key={u.number} className="flex flex-col gap-1">
              {/* The row names its unit; a whole book's row heads each of its units, as the Sections card does. */}
              {units.length > 1 && <h4 className="text-[13px] font-semibold">{t('unit', { unit: u.number })}</h4>}
              <div className="grid grid-cols-8 gap-1" role="group" aria-label={t('circleSections', { circle: circleTitle ?? line.title })}>
                {u.cells.map(c => (
                  <SectionCell key={c.id} href={c.href} number={c.number} studied={c.studied} facilitated={c.tutored}
                    label={t('sectionLabel', { section: c.number, studied: String(c.studied), facilitated: String(c.tutored), noted: 'false' })} />
                ))}
              </div>
            </div>
          ))}
          {circleHref && <Link href={circleHref as Route} className="flex min-h-11 items-center text-[13px] text-[#2b6cb0]">{t('openCircle', { circle: circleTitle ?? line.title })} ›</Link>}
        </div>
      )}
    </>
  );
}
