'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { tutorCirclesAction } from '@/app/actions';
import type { CircleOverview, StudyTutor } from '@/lib/clusterNotebook/types';
import type { Problem } from '@/lib/problem';
import { nameMatches } from '@/lib/search';
import { holdScroll, useViewState } from '@/lib/viewState';
import Card from './Card';
import { useCircleCounts } from './CircleOverviewLines';
import { TutorName } from './SignInIcon';
import { useText } from './useText';

/** Open circles first, then completed; each by name. */
const inOrder = (circles: CircleOverview[]) =>
  [...circles].sort((a, b) => Number(a.completed) - Number(b.completed) || a.title.localeCompare(b.title));

type Opened = { state: 'loading' } | { state: 'loaded'; circles: CircleOverview[] } | { state: 'failed'; problem: Problem };

/** The tutors of the circles in the caller's areas. A row opens in place to show that tutor's circles, loaded then. */
export default function TutorList({ tutors }: { tutors: StudyTutor[] }) {
  const t = useTranslations('accompanying');
  const home = useTranslations('home');
  const problems = useTranslations('problem');
  const app = useTranslations('app');
  const text = useText();
  const counts = useCircleCounts();
  // Kept for coming back: what was searched and which rows were open. Their circles are loaded again.
  const [search, setSearch] = useViewState('accompanying.tutorSearch', '');
  const [openIds, setOpenIds] = useViewState<string[]>('accompanying.openTutors', []);
  const [loads, setLoads] = useState<Record<string, Opened>>({});
  const asked = useRef(new Set<string>());
  const sorted = [...tutors].sort((a, b) => a.displayName.localeCompare(b.displayName));
  const found = sorted.filter(tutor => nameMatches(tutor.displayName, search));

  // Loads the circles of each open row not loaded yet: one just opened, or each reopened on coming back.
  useEffect(() => {
    for (const id of openIds) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      const release = holdScroll();
      tutorCirclesAction(id)
        .catch(() => ({ problem: 'failed' as const }))
        .then(result => {
          if (!asked.current.has(id)) return;
          setLoads(l => ({ ...l, [id]: 'circles' in result ? { state: 'loaded', circles: result.circles } : { state: 'failed', problem: result.problem } }));
        })
        .finally(release);
    }
  }, [openIds]);

  function toggle(id: string) {
    if (openIds.includes(id)) {
      // Closed: opening it again loads it afresh, so a failed load can be retried.
      asked.current.delete(id);
      setLoads(l => Object.fromEntries(Object.entries(l).filter(([key]) => key !== id)));
      setOpenIds(ids => ids.filter(other => other !== id));
    } else {
      setOpenIds(ids => [...ids, id]);
    }
  }

  return (
    <Card title={t('tutors')}>
      {tutors.length === 0 ? <p className="p-4 text-[15px]">{t('noTutors')}</p> : (
        <div className="flex flex-col gap-1 px-4 py-3">
          <label htmlFor="find-tutor" className="text-[13px] text-[#4a5568]">{t('find')}</label>
          <input id="find-tutor" type="search" autoComplete="off" value={search} onChange={e => setSearch(e.target.value)}
            placeholder={home('findPlaceholder')} className="field h-11" />
        </div>
      )}
      <p role="status" className={tutors.length > 0 && found.length === 0 ? 'px-4 pb-4 text-[15px]' : 'sr-only'}>
        {search && t('foundCount', { count: found.length })}
      </p>
      {found.length > 0 && (
        <ul className="max-h-[400px] overflow-y-auto border-t border-[#edf2f7]">
          {found.map(tutor => {
            const open = openIds.includes(tutor.individualId) ? loads[tutor.individualId] ?? { state: 'loading' as const } : undefined;
            const panel = `tutor-circles-${tutor.individualId}`;
            return (
              <li key={tutor.individualId} className="border-b border-[#edf2f7] last:border-b-0">
                <button type="button" aria-expanded={open !== undefined} aria-controls={panel} onClick={() => toggle(tutor.individualId)}
                  className="flex min-h-11 w-full items-start gap-2 px-4 py-3 text-left">
                  <span aria-hidden="true" className="w-3 shrink-0 pt-[3px] text-xs text-[#2c5282]">{open ? '▼' : '▶'}</span>
                  <span className="flex flex-col gap-[2px]">
                    <span className="text-[15px]"><TutorName name={tutor.displayName} account={tutor.account} held inSrp={tutor.inSrp} /></span>
                    <span className="text-[13px] text-[#4a5568]">
                      {[
                        t('tutorCounts', { open: tutor.openCircles, completed: tutor.completedCircles }),
                        // Suspended apart from completed (owner's Q71-1, cn #840); none said when none.
                        tutor.suspendedCircles > 0 ? t('tutorSuspended', { count: tutor.suspendedCircles }) : null,
                        tutor.lastGatheringOn ? t('lastGathering', { date: text.day(tutor.lastGatheringOn) }) : home('noGatherings'),
                      ].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </button>
                {open && (
                  <div id={panel} className="pb-2 pl-9 pr-4">
                    {open.state === 'loading' && <p className="py-2 text-sm text-[#4a5568]">{app('loading')}</p>}
                    {open.state === 'failed' && (
                      <p role="alert" className="py-2 text-sm">{open.problem === 'failed' ? t('tutorCirclesFailed') : problems(open.problem)}</p>
                    )}
                    {open.state === 'loaded' && open.circles.length === 0 && <p className="py-2 text-sm">{t('noTutorCircles')}</p>}
                    {open.state === 'loaded' && open.circles.length > 0 && (
                      <ul>
                        {inOrder(open.circles).map(c => (
                          <li key={c.id}>
                            <Link href={`/circles/${encodeURIComponent(c.id)}?from=accompanying`} className="flex min-h-11 flex-col justify-center gap-[2px] py-2">
                              <span className="flex justify-between gap-2">
                                <span className="text-[15px] font-semibold">{text.heading(c)} · {c.place}</span>
                                <span aria-hidden="true" className="shrink-0 text-[#2c5282]">›</span>
                              </span>
                              <span className="text-[13px] text-[#4a5568]">
                                {[c.completed ? t(c.suspended ? 'suspended' : 'completed') : t('active'), counts(c, false)].filter(Boolean).join(' · ')}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
