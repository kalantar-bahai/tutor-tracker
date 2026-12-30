import { activityTopLine, HISTORY_WORDS } from '@kalantar-bahai/activity-ui';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { Circle, CircleMember } from '@/lib/clusterNotebook/types';
import { unitsOf } from '@/lib/sections';
import Card from './Card';
import EarlierGatherings from './EarlierGatherings';
import { CircleFacts, useCompletedCount } from './MyStudy';
import SectionCell from './SectionCell';
import SrpMarks from './SrpMarks';
import { useText } from './useText';

const gatheringHref = (circleId: string, id: string) => `/circles/${encodeURIComponent(circleId)}/gatherings/${encodeURIComponent(id)}`;
/** Where a new gathering of the circle is recorded. */
export const recordHref = (circleId: string) => `/circles/${encodeURIComponent(circleId)}/gatherings/new` as const;

/** The circle's gatherings; "+ Add" in the heading only for those who may record one, as with the button at the top. */
export function CircleGatherings({ circle }: { circle: Circle }) {
  const t = useTranslations('circle');
  // An ended circle whose gatherings the caller may not see (a past tutor after 30 days, cn #701): no card.
  if (circle.completed && circle.gatherings.length === 0 && !circle.canRecord) return null;
  return <EarlierGatherings circleId={circle.id} gatherings={circle.gatherings} title={t('gatherings')}
    addHref={circle.canRecord ? recordHref(circle.id) : undefined} />;
}

/**
 * Its top line (#135, owner's one roster): its start and state, as activity-ui says them ("Started …", or "… – ✓ Completed
 * …"); what the circle studies and how many participants it has; then its place and tutors as its row in My study shows
 * them (#103), and "6 of 8 completed".
 */
export function CircleCovers({ circle }: { circle: Circle }) {
  const t = useTranslations('home');
  const text = useText();
  const count = useCompletedCount()(circle.summary);
  return (
    <div className="flex flex-col gap-1">
      <p className="text-[15px] font-semibold">{activityTopLine({
        startDate: circle.summary.startedOn, endDate: circle.summary.completedOn, completed: circle.completed, suspended: circle.suspended,
        startPrecision: circle.summary.startedOnPrecision, endPrecision: circle.summary.completedOnPrecision,
      })}</p>
      <p className="text-[15px]">{text.covers(circle)} · {t('participantCount', { count: circle.roster.filter(m => m.role === 'participant' && !m.possibleMatch).length })}</p>
      <CircleFacts circle={circle.summary} dates={null} />
      {count && <span className="text-[13px] text-[#4a5568]">{count}</span>}
    </div>
  );
}

/**
 * Whether they completed an ended circle's book (cn #704, #103), in the history rows' words: "completed", or a grey
 * "not completed", so "8 of 9" shows the one who didn't. None while open, on a suspended circle, or where not known.
 */
export function CompletedMark({ completed, suspended }: { completed: boolean | null; suspended: boolean }) {
  if (completed === null || suspended) return null;
  return completed
    ? <span className="text-[13px] text-[#276749]">{HISTORY_WORDS.completed}</span>
    : <span className="text-[13px] text-[#718096]">{HISTORY_WORDS.notCompleted}</span>;
}

/** The sections the circle covers, as a grid by unit: which it has studied. Retired ones only where studied. */
export function CircleSections({ circle }: { circle: Circle }) {
  const t = useTranslations('circle');
  const text = useText();
  return (
    <Card title={circle.book ? t('done', { book: text.book(circle.book) }) : t('doneNoBook')}>
      <SectionGrid circle={circle} />
    </Card>
  );
}

function SectionGrid({ circle }: { circle: Circle }) {
  const t = useTranslations('circle');
  const tUnit = useTranslations('progress');
  const studied = new Set(circle.studiedSectionIds);
  const units = unitsOf(circle.sections.filter(s => !s.retired || studied.has(s.id)));
  if (!circle.book) return <p className="px-4 py-3 text-[15px]">{t('noBook')}</p>;
  if (units.length === 0) return <p className="px-4 py-3 text-[15px]">{t('notSetUp')}</p>;
  return (
    <div className="flex flex-col gap-[14px] px-4 py-3">
      {units.map(u => {
        const count = u.sections.filter(s => studied.has(s.id)).length;
        return (
          <div key={u.number} className="flex flex-col gap-[6px]">
            <h3 className="text-sm font-semibold">
              {u.title ? tUnit('unitTitle', { unit: u.number, title: u.title }) : tUnit('unit', { unit: u.number })}
              <span className="font-normal text-[#4a5568]"> · {count === u.sections.length
                ? tUnit('all', { total: count }) : tUnit('count', { studied: count, total: u.sections.length })}</span>
            </h3>
            <ul className="grid grid-cols-8 gap-1">
              {u.sections.map(s => (
                <SectionCell key={s.id} number={s.number} studied={studied.has(s.id)} label={t('sectionLabel', { section: s.number, studied: String(studied.has(s.id)) })} />
              ))}
            </ul>
          </div>
        );
      })}
      <div className="legend" aria-hidden="true">
        <span><i className="cell cell-on" />{t('legendStudied')}</span>
        <span><i className="cell" />{tUnit('legendNot')}</span>
      </div>
    </div>
  );
}

/**
 * Those on the roster now in one role (#64: a Tutors card and a Participants card), each with their progress in the
 * circle's book. The participants' card also says who else there is, and what the counts mean.
 */
export function CircleRoster({ circle, role }: { circle: Circle; role: CircleMember['role'] }) {
  const t = useTranslations('circle');
  const tRecord = useTranslations('record');
  const total = circle.sections.filter(s => !s.retired).length;
  const people = circle.roster.filter(m => m.role === role);
  const participants = role === 'participant';
  return (
    <ul>
      {people.length === 0 && (participants ? circle.rosterOthers === 0 : true) && (
        <li className="px-4 py-3 text-[13px] text-[#4a5568]">{t('nobody')}</li>
      )}
      {people.map(m => {
        const progress = m.studiedCount !== null && total > 0 ? t('studied', { studied: m.studiedCount, total }) : null;
        const label = (
          <span className="flex flex-col">
            <span>{m.displayName}<SrpMarks inSrp={m.inSrp} possibleMatch={m.possibleMatch} /></span>
            {m.individualId === null && <span className="text-[13px] text-[#4a5568]">{t('unheld')}</span>}
            <CompletedMark completed={m.completed} suspended={circle.suspended} />
          </span>
        );
        // A progress page only for those whose record the caller may read (cluster-notebook gives their count).
        return (
          <li key={m.attendeeKey} className="flex flex-wrap items-center border-b border-[#edf2f7] last:border-b-0">
            {m.individualId !== null && m.studiedCount !== null ? (
              <Link href={`/people/${encodeURIComponent(m.individualId)}`}
                className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 px-4 py-3 text-[15px]">
                {label}
                <span className="shrink-0 text-[13px] text-[#4a5568]">{progress} ›</span>
              </Link>
            ) : (
              <div className="flex min-h-11 min-w-0 flex-1 items-center justify-between gap-2 px-4 py-3 text-[15px]">
                {label}
                {progress && <span className="shrink-0 text-[13px] text-[#4a5568]">{progress}</span>}
              </div>
            )}
          </li>
        );
      })}
      {participants && circle.rosterOthers > 0 && (
        <li className="px-4 py-3 text-[13px] text-[#4a5568]">{tRecord('othersOnRoster', { count: circle.rosterOthers })}</li>
      )}
      {participants && total > 0 && circle.roster.some(m => m.studiedCount !== null) && (
        <li className="border-t border-[#edf2f7] px-4 py-3 text-[13px] text-[#4a5568]">{t('studiedHint')}</li>
      )}
    </ul>
  );
}

/** The gatherings' notes, newest first, each closed to its day and first line until tapped. */
export function GatheringNotes({ circle }: { circle: Circle }) {
  const t = useTranslations('circle');
  const text = useText();
  // From cluster-notebook's gatheringNotes (#101): a past tutor reads them without the gatherings list.
  const noted = circle.gatheringNotes.filter(g => g.note.trim());
  if (noted.length === 0) return <p className="px-4 py-3 text-[15px]">{t('noNotes')}</p>;
  return noted.map((g, i) => (
    <details key={g.gatheringId ?? `${g.date}-${i}`} className="group border-b border-[#edf2f7] last:border-b-0">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="w-3 shrink-0 text-[13px] text-[#2c5282]">
          <span className="group-open:hidden">▶</span><span className="hidden group-open:inline">▼</span>
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-[13px] font-semibold">{text.day(g.date)}</span>
          <span className="truncate text-[15px] group-open:hidden">{g.note.trim().split('\n')[0]}</span>
        </span>
      </summary>
      <div className="flex flex-col gap-2 px-4 pb-3 pl-9">
        <p className="whitespace-pre-wrap text-[15px] leading-[1.4]">{g.note.trim()}</p>
        {g.gatheringId && <Link href={gatheringHref(circle.id, g.gatheringId)} className="text-[13px] font-semibold text-[#2c5282]">{t('openGathering')} ›</Link>}
      </div>
    </details>
  ));
}
