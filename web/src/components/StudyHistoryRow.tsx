'use client';

import { ActivityRecordRow, type ActivityLine } from '@kalantar-bahai/activity-ui';
import type { Route } from 'next';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

export type CircleCell = { id: string; href: string; unitNumber: number; number: number; studied: boolean; tutored: boolean };

/**
 * One row of a book's history (#87): activity-ui's row, which opens to the sections of that circle alone, blue where
 * they studied there and orange where they tutored there, and a link to the circle when they can see it.
 */
export default function StudyHistoryRow({ line, count, note, done, circleHref, circleTitle, cells }: {
  line: ActivityLine; count?: string; note?: string; done?: boolean; circleHref?: string; circleTitle?: string; cells: CircleCell[];
}) {
  const t = useTranslations('study');
  const [open, setOpen] = useState(false);
  const opens = cells.length > 0 || Boolean(circleHref);
  return (
    <>
      <ActivityRecordRow line={line} count={count} note={note} done={done} onOpen={opens ? () => setOpen(o => !o) : undefined} expanded={opens ? open : undefined} />
      {open && (
        <div className="flex flex-col gap-2 pb-2 pl-6 pt-1">
          {cells.length > 0 && (
            <div className="grid grid-cols-8 gap-1" role="group" aria-label={t('circleSections', { circle: circleTitle ?? line.title })}>
              {cells.map(c => (
                <Link key={c.id} href={c.href as Route}
                  aria-label={[`${c.unitNumber}.${c.number}`, [c.studied && t('legendStudiedHere'), c.tutored && t('legendFacilitated')].filter(Boolean).join(', ')].filter(Boolean).join(': ')}
                  className={`cell h-8 rounded-md text-[12px] ${c.studied ? 'cell-on' : ''}`}>
                  {c.unitNumber}.{c.number}
                  {c.tutored && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[4px] border-t border-white bg-[#c05621]" />}
                </Link>
              ))}
            </div>
          )}
          {circleHref && <Link href={circleHref as Route} className="flex min-h-11 items-center text-[13px] text-[#2b6cb0]">{t('openCircle', { circle: circleTitle ?? line.title })} ›</Link>}
        </div>
      )}
    </>
  );
}
