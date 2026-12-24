'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Circle } from '@/lib/clusterNotebook/types';
import Card from './Card';
import { useText } from './useText';

const FIRST = 5;

/**
 * The way to a saved gathering: this circle's, newest first, with how many came.
 * With addHref, the heading also has "+ Add", the way to record a new one.
 */
export default function EarlierGatherings({ circleId, gatherings, title, addHref }:
  { circleId: string; gatherings: Circle['gatherings']; title?: string; addHref?: string }) {
  const t = useTranslations('record');
  const text = useText();
  const [all, setAll] = useState(false);
  const add = addHref && (
    <Link href={addHref} aria-label={t('title')}
      className="flex min-h-11 items-center px-4 text-[13px] font-semibold text-[#2c5282]">
      {t('add')}
    </Link>
  );
  return (
    <Card title={title ?? t('earlier')} action={add || undefined}>
      {gatherings.length === 0 && <p className="p-4 text-[15px]">{t('noEarlier')}</p>}
      {(all ? gatherings : gatherings.slice(0, FIRST)).map(g => (
        <Link key={g.id} href={`/circles/${encodeURIComponent(circleId)}/gatherings/${encodeURIComponent(g.id)}`}
          className="flex min-h-11 items-center justify-between gap-2 border-b border-[#edf2f7] px-4 py-3 last:border-b-0">
          <span className="flex flex-col gap-1">
            <span className="text-[15px] font-semibold">{text.day(g.date)}</span>
            <span className="text-[13px] text-[#4a5568]">{text.sections(g.sections)} · {t('came', { count: g.attendeeCount })}</span>
          </span>
          <span aria-hidden="true" className="text-[#2c5282]">›</span>
        </Link>
      ))}
      {!all && gatherings.length > FIRST && (
        <button type="button" className="h-11 w-full text-sm font-semibold text-[#2c5282]" onClick={() => setAll(true)}>
          {t('showAll', { count: gatherings.length })}
        </button>
      )}
    </Card>
  );
}
