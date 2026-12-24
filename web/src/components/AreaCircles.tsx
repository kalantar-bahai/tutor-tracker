'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  ageOf, ALL_BOOKS, bookOptions, byPlace, byStatus, filterCircles, NO_BOOK, placeMatches, type Age, type Status,
} from '@/lib/accompanying';
import type { CircleOverview } from '@/lib/clusterNotebook/types';
import { useViewState } from '@/lib/viewState';
import type { ShownCreate } from '@/lib/nucleusAssistant';
import Card from './Card';
import { CompletedTag, useCircleCounts } from './CircleOverviewLines';
import { CircleStartRows, StartCircleLink } from './NucleusAssistant';
import { TutorName } from './SignInIcon';
import { useText } from './useText';

// Readable on white (4.5:1 or more), told apart by lightness too.
const AGE_COLOR: Record<Age, string> = { young: 'text-[#276749]', halfYear: 'text-[#975a16]', year: 'text-[#c53030]' };
const AGE_TEXT = { young: 'ageYoung', halfYear: 'ageHalfYear', year: 'ageYear' } as const;
const STATUSES: { value: Status; label: 'statusActive' | 'statusCompleted' | 'statusAll' }[] =
  [{ value: 'active', label: 'statusActive' }, { value: 'completed', label: 'statusCompleted' }, { value: 'all', label: 'statusAll' }];

/**
 * Circles in the caller's areas, open and completed, filtered here by status, place and book, by place. `today`
 * (YYYY-MM-DD, the cluster's) colours an active circle's start date by its age. Filters and open places are kept for
 * coming back. With addHref, "+ Add" for a new circle; `creates`, the caller's new ones SRP doesn't show yet, come first.
 */
export default function AreaCircles({ circles, today, addHref = null, creates = [] }:
  { circles: CircleOverview[]; today: string; addHref?: string | null; creates?: ShownCreate[] }) {
  const t = useTranslations('accompanying');
  const text = useText();
  const [status, setStatus] = useViewState<Status>('accompanying.status', 'active');
  const [placeText, setPlaceText] = useViewState('accompanying.placeText', '');
  const [placeId, setPlaceId] = useViewState<string | null>('accompanying.placeId', null);
  const [book, setBook] = useViewState('accompanying.book', ALL_BOOKS);
  const [openPlaces, setOpenPlaces] = useViewState<string[]>('accompanying.openPlaces', []);

  const ofStatus = byStatus(circles, status);
  const shown = filterCircles(circles, { status, placeId, book });
  const matches = placeId === null ? placeMatches(ofStatus, placeText) : [];
  const books = bookOptions(filterCircles(circles, { status, placeId, book: ALL_BOOKS }), book, circles);
  const togglePlace = (id: string) => setOpenPlaces(ids => (ids.includes(id) ? ids.filter(other => other !== id) : [...ids, id]));

  return (
    <Card title={t('circles')} action={addHref ? <StartCircleLink href={addHref} /> : undefined}>
      <CircleStartRows creates={creates} />
      {circles.length === 0 ? <p className="p-4 text-[15px]">{t('noCircles')}</p> : (
        <>
          <div role="search" aria-label={t('filters')} className="flex flex-col gap-3 border-b border-[#edf2f7] px-4 py-3">
            <div role="group" aria-label={t('status')} className="flex overflow-hidden rounded-[8px] border border-[#2c5282]">
              {STATUSES.map(s => (
                <button key={s.value} type="button" aria-pressed={status === s.value} onClick={() => setStatus(s.value)}
                  className={`h-11 flex-1 text-sm font-semibold ${status === s.value ? 'bg-[#2c5282] text-white' : 'bg-white text-[#2c5282]'}`}>
                  {t(s.label)}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="place" className="text-[13px] text-[#4a5568]">{t('place')}</label>
              <div className="flex gap-2">
                {/* Text, not search: the × beside it clears it, and a second, built-in × would only confuse. */}
                <input id="place" type="text" enterKeyHint="search" autoComplete="off" value={placeText} placeholder={t('placePlaceholder')}
                  aria-describedby={matches.length > 0 ? 'place-matches' : undefined}
                  onChange={e => { setPlaceText(e.target.value); setPlaceId(null); }} className="field h-11 min-w-0 flex-1" />
                {placeText !== '' && (
                  <button type="button" aria-label={t('clearPlace')} onClick={() => { setPlaceText(''); setPlaceId(null); }}
                    className="h-11 w-11 shrink-0 rounded-[8px] border border-[#cbd5e0] bg-white text-lg text-[#4a5568]">×</button>
                )}
              </div>
              {matches.length > 0 && (
                <ul id="place-matches" aria-label={t('placeMatches')} className="overflow-hidden rounded-[8px] border border-[#cbd5e0]">
                  {matches.map(p => (
                    <li key={p.id} className="border-b border-[#edf2f7] last:border-b-0">
                      <button type="button" onClick={() => { setPlaceId(p.id); setPlaceText(p.name); }}
                        className="flex min-h-11 w-full items-center gap-1 px-3 text-left text-[15px]">
                        {p.name}<span className="text-[13px] text-[#4a5568]"> · {t('circleCount', { count: p.count })}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {placeId === null && placeText.trim() !== '' && matches.length === 0 && (
                <p className="text-[13px] text-[#4a5568]">{t('noPlaceMatches')}</p>
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor="book" className="text-[13px] text-[#4a5568]">{t('book')}</label>
              <select id="book" value={book} onChange={e => setBook(e.target.value)} className="field h-11">
                <option value={ALL_BOOKS}>{t('allBooks')}</option>
                {books.map(b => (
                  <option key={b.value} value={b.value}>{b.value === NO_BOOK || !b.book ? text.covers({ book: null, unitNumber: null }) : text.heading({ title: '', book: b.book, unitNumber: null })}</option>
                ))}
              </select>
            </div>
            <p role="status" className="text-[13px] text-[#4a5568]">{t('circleCount', { count: shown.length })}</p>
          </div>
          {shown.length === 0 && <p className="p-4 text-[15px]">{t('noMatch')}</p>}
          {byPlace(shown).map(group => {
            const open = group.id === placeId || openPlaces.includes(group.id);
            const panel = `place-${group.id}`;
            return (
              <div key={group.id} className="border-b border-[#edf2f7] last:border-b-0">
                <h3>
                  <button type="button" aria-expanded={open} aria-controls={panel} onClick={() => togglePlace(group.id)}
                    className="flex min-h-12 w-full items-center gap-2 bg-[#f7fafc] px-4 py-2 text-left">
                    <span aria-hidden="true" className="w-3 shrink-0 text-xs text-[#2c5282]">{open ? '▼' : '▶'}</span>
                    <span className="flex-1 text-[15px] font-semibold">{group.place}</span>
                    <span className="text-[13px] text-[#4a5568]">{t('circleCount', { count: group.circles.length })}</span>
                  </button>
                </h3>
                {open && (
                  <ul id={panel}>
                    {group.circles.map(c => <CircleRow key={c.id} circle={c} today={today} />)}
                  </ul>
                )}
              </div>
            );
          })}
        </>
      )}
    </Card>
  );
}

/** One circle: book, place and start, tutors, counts, last gathering. */
function CircleRow({ circle: c, today }: { circle: CircleOverview; today: string }) {
  const t = useTranslations('accompanying');
  const home = useTranslations('home');
  const text = useText();
  const counts = useCircleCounts();
    const age = !c.completed && c.startedOn ? ageOf(c.startedOn, today) : null;
    return (
      <li className="border-t border-[#edf2f7]">
        <Link href={`/circles/${encodeURIComponent(c.id)}?from=accompanying`} className="flex flex-col gap-1 px-4 py-[14px]">
          <span className="flex justify-between gap-2">
            <span className="text-base font-semibold">{text.heading(c)}</span>
            <span aria-hidden="true" className="shrink-0 text-[#2c5282]">›</span>
          </span>
          <span className="text-sm text-[#4a5568]">
            {c.place}
            {c.startedOn && (
              <>
                {' · '}
                <span className={age ? `font-semibold ${AGE_COLOR[age]}` : undefined}>{t('started', { date: text.day(c.startedOn) })}</span>
                {age && <span className="sr-only">, {t(AGE_TEXT[age])}</span>}
              </>
            )}
          </span>
          {c.tutors.length > 0 && (
            <span className="flex flex-wrap gap-x-3 text-sm">
              {c.tutors.map((tutor, i) => (
                <TutorName key={tutor.individualId ?? `unheld-${i}`} name={tutor.displayName} account={tutor.account} held={tutor.individualId !== null} inSrp={tutor.inSrp} />
              ))}
            </span>
          )}
          <span className="text-sm text-[#4a5568]">{counts(c)}</span>
          <span className="flex flex-wrap items-center gap-2 text-[13px] text-[#4a5568]">
            {c.lastGatheringOn ? t('lastGathering', { date: text.day(c.lastGatheringOn) }) : home('noGatherings')}
            {c.completed && <CompletedTag />}
          </span>
        </Link>
      </li>
    );
  }
