import { activityLines, DATE_NOT_RECORDED, formatActivityDate, HISTORY_WORDS } from '@kalantar-bahai/activity-ui';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import MyStudyCheck from './MyStudyCheck';
import type { MySectionNote, MyStudy, MyStudyBook, MyStudyCircle, MyStudySection, StudyRecord, StudyRole, StudySummary } from '@/lib/clusterNotebook/types';
import { bookHistory, bookLabel, circleSections, circlesNow, countOf, nowOn, recordFacts, recordSections, type BookCount } from '@/lib/myStudy';
import SectionCell from './SectionCell';
import StudyHistoryRow from './StudyHistoryRow';
import { unitsOf } from '@/lib/sections';
import { MINE, studyLinks, type StudyOwner } from '@/lib/studyLinks';
import Card from './Card';
import { useText } from './useText';

/** A book of My study, opened below the tiles (#87): in the address, so Back closes it and a link reopens it. */
export const bookHref = (key: string) => studyLinks(MINE).book(key);
/** My study with no book open. */
export const STUDY_HREF = studyLinks(MINE).base;

/** The corner dot of a book they are on now (#87): blue studying, orange tutoring. */
const NOW_DOT = { studying: 'bg-[#2b6cb0]', tutoring: 'bg-[#c05621]' } as const;

const SQUARE: Record<BookCount['state'], string> = {
  done: 'border-[#2c5282] bg-[#2c5282] text-white',
  // The fill comes from below, in proportion (its style); the number's colour follows what lies under its middle.
  part: 'border-2 border-[#2c5282]',
  none: 'border-[#e2e8f0] bg-[#edf2f7] text-[#4a5568]',
  notSetUp: 'border-dashed border-[#cbd5e0] bg-[#f7fafc] text-[#4a5568]',
};

/**
 * Every book in the book list, each square showing how much of it they have studied, and a dot in its corner while they
 * are on one of its circles now (#87). A square opens its book below (`chosen`, ringed). Under them, what their record
 * has that matches no book (Q287), and the check of their own SRP record (Q35 B).
 */
export function AllBooks({ study, chosen = null, check = false, owner = MINE, inSrp = true }: {
  study: MyStudy; chosen?: string | null; check?: boolean; owner?: StudyOwner; inSrp?: boolean;
}) {
  const t = useTranslations('study');
  const links = studyLinks(owner);
  const text = useText();
  const nows = new Map(study.books.map(b => [b.book.key, nowOn(study.circles, b.book.key)]));
  return (
    <Card title={t('allBooks')}>
      <div className="flex flex-col gap-3 px-4 py-3">
        <ul className="grid grid-cols-7 gap-[6px]">
          {study.books.map(b => {
            const count = countOf(b);
            const now = nows.get(b.book.key) ?? null;
            const label = t('square', {
              book: text.heading({ title: '', book: b.book, unitNumber: null }), state: count.state, studied: count.studied, total: count.total, facilitated: count.facilitated, now: now ?? 'none',
            });
            const open = b.book.key === chosen;
            return (
              <li key={b.book.key} className="relative">
                <Link href={open ? links.base : links.book(b.book.key)} scroll={false} aria-label={label} title={label}
                  aria-current={open ? 'true' : undefined}
                  style={count.state === 'part' ? {
                    background: `linear-gradient(to top, #2c5282 ${count.percent}%, #ebf4ff 0)`, color: count.percent >= 50 ? 'white' : '#1a365d',
                  } : undefined}
                  className={`flex h-11 items-center justify-center rounded-[8px] border text-[13px] font-bold ${SQUARE[count.state]} ${open ? 'ring-2 ring-[#2b6cb0] ring-offset-2' : ''}`}>
                  {bookLabel(b.book)}
                </Link>
                {/* Tutored (cn #692): a thin orange bar under the square, filled by share. */}
                {count.facilitated > 0 && (
                  <span aria-hidden="true" className="mt-[3px] block h-[4px] overflow-hidden rounded bg-[#feebc8]">
                    <span className="block h-full bg-[#c05621]" style={{ width: `${count.facilitatedPercent}%` }} />
                  </span>
                )}
                {now && <span aria-hidden="true" className={`pointer-events-none absolute -right-[3px] -top-[3px] h-[9px] w-[9px] rounded-full border-[1.5px] border-white ${NOW_DOT[now]}`} />}
              </li>
            );
          })}
        </ul>
        <div className="legend" aria-hidden="true">
          <span><i className="cell" style={{ background: '#2c5282', borderColor: '#2c5282' }} />{t('legendDone')}</span>
          <span><i className="cell" style={{ background: 'linear-gradient(to top, #2c5282 50%, #ebf4ff 0)', borderColor: '#2c5282' }} />{t('legendPart')}</span>
          <span><i className="cell" style={{ background: '#edf2f7', borderColor: '#e2e8f0' }} />{t('legendNone')}</span>
          {study.books.some(b => countOf(b).facilitated > 0) && (
            <span><i className="flex flex-col justify-end" style={{ height: 18 }}><span className="block h-[4px] w-[18px] rounded bg-[#c05621]" /></i>{t('legendFacilitated')}</span>
          )}
          {[...nows.values()].includes('studying') && <span><span className={`mx-[4.5px] inline-block h-[9px] w-[9px] rounded-full ${NOW_DOT.studying}`} />{t('legendStudyingNow')}</span>}
          {[...nows.values()].includes('tutoring') && <span><span className={`mx-[4.5px] inline-block h-[9px] w-[9px] rounded-full ${NOW_DOT.tutoring}`} />{t('legendTutoringNow')}</span>}
        </div>
      </div>
      {/* What their SRP record has that matches none of the books (Q35 C): one quiet row each, by SRP's name, with no
          heading (owner's Q287); it counts nothing and opens nothing. */}
      {study.unmatched.map((r, i) => (
        <div key={`unmatched-${i}`} className="flex flex-col gap-1 border-t border-[#edf2f7] px-4 py-3">
          <span className="text-[15px] font-semibold">{r.studyItem}</span>
          <span className="text-[13px] text-[#4a5568]">
            {/* In progress or repeating, as SRP's page shows it (Q47), in place of the mark. */}
            {r.status === 'IN_PROGRESS' || r.status === 'REPEATING'
              ? t('recordFact', { role: r.role, state: r.status === 'REPEATING' ? 'repeating' : 'now', date: 'none' })
              : unmatchedState(r)}
          </span>
        </div>
      ))}
      {/* Their own SRP record, checked when My study opens (Q35 B): what it finds joins the books above. */}
      {check && <MyStudyCheck person={owner.kind === 'person' ? owner.id : undefined} inSrp={inSrp} />}
    </Card>
  );
}

/** "completed May 2025", "completed", or "not completed", in the history's own words (activity-ui). */
const unmatchedState = (r: StudyRecord) => !r.completed ? HISTORY_WORDS.notCompleted
  : r.endedOn ? `${HISTORY_WORDS.completed} ${formatActivityDate(r.endedOn, r.endedOnPrecision ?? undefined)}` : HISTORY_WORDS.completed;

/** A book opened below the squares (#87): its name with × to close it, its progress, its sections, and its history. */
export function BookPanel({ study, book, owner = MINE }: { study: MyStudy; book: MyStudyBook; owner?: StudyOwner }) {
  const t = useTranslations('study');
  const links = studyLinks(owner);
  const text = useText();
  const name = text.heading({ title: '', book: book.book, unitNumber: null });
  const count = countOf(book);
  const facts = recordFacts(book);
  return (
    <>
      <section aria-label={name} className="flex flex-col gap-2 rounded-[10px] border border-[#e2e8f0] bg-white py-2 pl-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold">{name}</h2>
          <Link href={links.base} scroll={false} aria-label={t('closeBook', { book: name })}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-[20px] text-[#4a5568]">×</Link>
        </div>
        {count.total > 0 && (
          <span className="flex flex-col gap-1 pr-4">
            <Bar label={t('studiedBar')} count={count.studied} total={count.total} percent={count.percent} colour="#2c5282" track="#edf2f7" />
            <Bar label={t('facilitatedBar')} count={count.facilitated} total={count.total} percent={count.facilitatedPercent} colour="#c05621" track="#feebc8" />
          </span>
        )}
        {facts.length > 0 && (
          <p className="pr-4 text-[13px] text-[#4a5568]">
            {facts.map(f => t('recordFact', { role: f.role, state: f.state, date: f.endedOn ? formatActivityDate(f.endedOn, f.precision ?? undefined) : 'none' })).join(' · ')}
          </p>
        )}
      </section>
      <BookSections book={book} notes={study.notes} owner={owner} />
      <BookHistory circles={study.circles} book={book} owner={owner} />
    </>
  );
}

export function ProgressBar({ count }: { count: BookCount }) {
  const t = useTranslations('study');
  return (
    <span className="flex items-center gap-2 text-[13px] text-[#4a5568]">
      <span className="h-2 flex-1 overflow-hidden rounded bg-[#edf2f7]" aria-hidden="true">
        <span className="block h-full bg-[#2c5282]" style={{ width: `${count.percent}%` }} />
      </span>
      <span>{t('progress', { studied: count.studied, total: count.total })}</span>
    </span>
  );
}

/** A book's Studied or Facilitated bar (#87): its name, the bar, and "n of N". */
function Bar({ label, count, total, percent, colour, track }: { label: string; count: number; total: number; percent: number; colour: string; track: string }) {
  const t = useTranslations('study');
  return (
    <span className="flex items-center gap-2 text-[13px] text-[#4a5568]">
      <span className="w-[76px] shrink-0">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded" style={{ background: track }} aria-hidden="true">
        <span className="block h-full" style={{ width: `${percent}%`, background: colour }} />
      </span>
      <span className="shrink-0">{t('barCount', { count, total })}</span>
    </span>
  );
}

/**
 * "Started Sep 7, 2026", or "Jun 12, 2026 – Jun 14, 2026" once completed; a completed one with no end date in SRP says
 * so, never making one up (#72). A suspended one adds "Suspended" (#103).
 */
export function useCircleDates() {
  const t = useTranslations('study');
  // History dates in activity-ui's one wording (formatActivityDate, #72 step A2): never a made-up day.
  // Each as precisely as SRP holds it (cn #657): "May 2025" for a month, never a made-up day.
  return (c: StudySummary) => [ended(c), c.suspended ? t('suspended') : null].filter(Boolean).join(' · ') || null;
  function ended(c: StudySummary) {
    const started = c.startedOn && t('started', { date: formatActivityDate(c.startedOn, c.startedOnPrecision ?? undefined) });
    if (c.completed && !c.completedOn) return [started, DATE_NOT_RECORDED].filter(Boolean).join(' · ');
    return c.completed && c.startedOn && c.completedOn
      ? t('dates', { from: formatActivityDate(c.startedOn, c.startedOnPrecision ?? undefined), to: formatActivityDate(c.completedOn, c.completedOnPrecision ?? undefined) })
      : started || null;
  }
}

/**
 * "6 of 8 completed", for a completed circle with its count; none for a suspended one, which no one completes (#103).
 */
export function useCompletedCount() {
  const t = useTranslations('home');
  return (c: StudySummary) => c.completed && !c.suspended && c.participantsOnLastBook
    ? t('participantsCompleted', { completed: c.participantsCompleted ?? 0, total: c.participantsOnLastBook }) : undefined;
}

/** Place, dates and tutors, on one line. dates: in place of the circle's own (a person's own page, #103). */
export function CircleFacts({ circle, dates: own }: { circle: StudySummary; dates?: string | null }) {
  const t = useTranslations('study');
  const format = useFormatter();
  const dates = useCircleDates();
  const tutors = circle.tutors.map(x => x.displayName);
  return (
    <span className="text-[13px] text-[#4a5568]">
      {[circle.place, own !== undefined ? own : dates(circle), tutors.length ? t('tutors', { count: tutors.length, names: format.list(tutors) }) : t('noTutor')]
        .filter(Boolean).join(' · ')}
    </span>
  );
}

/** The book's sections by unit: dark where studied in any circle, ✎ where they have a note. */
export function BookSections({ book, notes, owner = MINE }: { book: MyStudyBook; notes: MySectionNote[]; owner?: StudyOwner }) {
  const t = useTranslations('study');
  const links = studyLinks(owner);
  const tProgress = useTranslations('progress');
  const noted = new Set(notes.filter(n => n.text.trim()).map(n => n.sectionId));
  const studied = new Set(book.sections.filter(s => s.studied).map(s => s.id));
  const tutored = new Set(book.sections.filter(s => s.facilitated).map(s => s.id));
  const units = unitsOf(book.sections);
  return (
    <Card title={t('sections')}>
      {units.length === 0 ? <p className="p-4 text-[15px]">{t('notSetUp')}</p> : (
        <div className="flex flex-col gap-[14px] px-4 py-3">
          {units.map(u => (
            <div key={u.number} className="flex flex-col gap-[6px]">
              <h3 className="text-sm font-semibold">
                {u.title ? tProgress('unitTitle', { unit: u.number, title: u.title }) : tProgress('unit', { unit: u.number })}
                <span className="font-normal text-[#4a5568]"> · {tProgress('count', { studied: u.sections.filter(s => studied.has(s.id)).length, total: u.sections.length })}</span>
              </h3>
              <div className="grid grid-cols-8 gap-1">
                {u.sections.map(s => (
                  <SectionCell key={s.id} href={links.section(s.id)} number={s.number} studied={studied.has(s.id)} facilitated={tutored.has(s.id)} noted={noted.has(s.id)}
                    label={t('sectionLabel', { section: s.number, studied: String(studied.has(s.id)), facilitated: String(tutored.has(s.id)), noted: String(noted.has(s.id)) })} />
                ))}
              </div>
            </div>
          ))}
          <div className="legend" aria-hidden="true">
            <span><i className="cell cell-on" />{tProgress('legendStudied')}</span>
            <span><i className="cell cell-on"><span className="absolute inset-x-0 bottom-0 h-[4px] border-t border-white bg-[#c05621]" /></i>{t('legendFacilitated')}</span>
            <span><i className="cell" /><span className="-ml-1 text-[11px]">✎</span>{t(owner.kind === 'mine' ? 'yourNotes' : 'notes')}</span>
            <span><i className="cell" />{tProgress('legendNot')}</span>
          </div>
        </div>
      )}
    </Card>
  );
}

type SectionTime = { key: string; date: string | null; circleId: string | null; text: string };

/**
 * Each time they studied (or tutored) a section, newest first, undated last (#111, owner's Q56): every gathering where
 * they had it in that role, and every record that counts it (cn #715): a circle's with its end date, "Studied, Jun 2023"
 * for one with no circle, never a word of where it comes from (Q38).
 */
function useSectionTimes(section: MyStudySection, role: StudyRole, now: MyStudyCircle[] = []): SectionTime[] {
  const t = useTranslations('study');
  const text = useText();
  const said = (circle: string | null, date: string | null, at: string) => role === 'tutor'
    ? (circle ? t('tutoredIn', { circle, date: at }) : date ? t('studiedOn', { role, date: at }) : t('tutoredOnly'))
    : (circle ? t('studiedIn', { role, circle, date: at }) : date ? t('studiedOn', { role, date: at }) : t('studiedOnly'));
  const times = [
    ...section.occasions.filter(o => o.role === role).map((o, i): SectionTime =>
      ({ key: `g-${o.gatheringId ?? i}-${o.date}`, date: o.date, circleId: o.circleId, text: said(o.circleTitle, o.date, text.day(o.date)) })),
    ...section.records.filter(r => r.role === role).map((r, i): SectionTime => ({
      key: `r-${r.circleId ?? i}-${r.endedOn}`, date: r.endedOn, circleId: r.circleId,
      text: said(r.circleTitle, r.endedOn, formatActivityDate(r.endedOn, r.endedOnPrecision ?? undefined)),
    })),
  ];
  times.sort((x, y) => Number(x.date === null) - Number(y.date === null) || (y.date ?? '').localeCompare(x.date ?? ''));
  // An open circle they're on now that covers it, with no gathering there yet (#115): first, as the latest.
  const since = (c: MyStudyCircle) => c.startedOn ? formatActivityDate(c.startedOn, c.startedOnPrecision ?? undefined) : null;
  return [...now.map((c): SectionTime => ({ key: `now-${c.id}`, date: null, circleId: c.id,
    text: t('inNow', { role, circle: c.title, since: since(c) ?? 'none' }) })), ...times];
}

/** One list of times, each opening its circle where the viewer may, and "this circle" on the one they came from (#111). */
function SectionTimes({ times, role, bookKey, owner, fromCircle }: { times: SectionTime[]; role: StudyRole; bookKey: string; owner: StudyOwner; fromCircle?: string }) {
  const t = useTranslations('study');
  const links = studyLinks(owner);
  return times.map(x => {
    const href = x.circleId ? links.circle(x.circleId, role, bookKey) : null;
    return (
      <p key={x.key} className="flex flex-wrap items-baseline gap-x-2 border-b border-[#edf2f7] px-4 py-3 text-[15px] last:border-b-0">
        {href ? <Link href={href} className="text-[#2b6cb0]">{x.text}</Link> : <span>{x.text}</span>}
        {fromCircle && x.circleId === fromCircle && <span className="rounded-full bg-[#ebf8ff] px-2 py-[1px] text-xs font-semibold text-[#2c5282]">{t('thisCircle')}</span>}
      </p>
    );
  });
}

/**
 * "As a participant" (#87, #111): every time they studied the section, by a gathering or a record. Tutoring it counts as
 * studying it, said so when that is all there is.
 */
export function StudiedWhen({ section, bookKey = '', owner = MINE, fromCircle, circles = [] }: { section: MyStudySection; bookKey?: string; owner?: StudyOwner; fromCircle?: string; circles?: MyStudyCircle[] }) {
  const t = useTranslations('study');
  const times = useSectionTimes(section, 'participant', circlesNow(circles, bookKey, section, 'participant'));
  const counted = times.some(x => !x.key.startsWith('now-'));
  return (
    <Card title={t('asParticipant')}>
      {!counted && section.facilitated && <p className="p-4 text-[15px]">{t('studiedByTutoring')}</p>}
      {times.length === 0 && !section.facilitated && <p className="p-4 text-[15px]">{t('notStudied')}</p>}
      <SectionTimes times={times} role="participant" bookKey={bookKey} owner={owner} fromCircle={fromCircle} />
    </Card>
  );
}

/**
 * "As a tutor" (#87, #111): every time they tutored it, by a gathering or a record, circles kept only in SRP included.
 * Its gatherings' notes are in the section's Notes (SectionNotes). bookKey: the section's book, which its circle's Back
 * returns to (#101).
 */
export function TutoredWhen({ section, bookKey, owner = MINE, fromCircle, circles = [] }: { section: MyStudySection; bookKey: string; owner?: StudyOwner; fromCircle?: string; circles?: MyStudyCircle[] }) {
  const t = useTranslations('study');
  const times = useSectionTimes(section, 'tutor', circlesNow(circles, bookKey, section, 'tutor'));
  const counted = times.some(x => !x.key.startsWith('now-'));
  return (
    <Card title={t('asTutor')}>
      {!counted && section.facilitatedFromRecords && <p className="p-4 text-[15px]">{t('tutoredOnly')}</p>}
      {times.length === 0 && !section.facilitatedFromRecords && <p className="p-4 text-[15px]">{t('notTutored')}</p>}
      <SectionTimes times={times} role="tutor" bookKey={bookKey} owner={owner} fromCircle={fromCircle} />
    </Card>
  );
}

/**
 * Their circles for a book and its records, one list in activity-ui's history rows (#72 step A2): 🎓 tutored or 📖 took
 * part, the place, the book and dates, a tutor's "6 of 8 completed", and where a record comes from. A circle they can
 * see opens; one only taken part in, not completed, is grey.
 */
export function BookHistory({ circles, book, owner = MINE }: { circles: MyStudyCircle[]; book: MyStudyBook; owner?: StudyOwner }) {
  const t = useTranslations();
  const links = studyLinks(owner);
  const completedCount = useCompletedCount();
  const studyItem = (unit: number | null) => {
    const name = t('text.book', { book: book.book.number });
    return unit === null ? name : t('text.bookUnit', { book: name, unit });
  };
  const entries = bookHistory(circles, book, studyItem);
  const lines = activityLines(entries.map(e => e.record));
  // activityLines puts current ones first; keep each line with its entry.
  const ordered = [...entries.filter(e => e.record.current), ...entries.filter(e => !e.record.current)];
  return (
    <Card title={t(owner.kind === 'mine' ? 'study.yourCircles' : 'study.theirCircles')}>
      {ordered.length === 0 && <p className="p-4 text-[15px]">{t(owner.kind === 'mine' ? 'study.noCircles' : 'study.noTheirCircles')}</p>}
      <ul>
        {ordered.map((e, i) => {
          const c = e.circle;
          const count = c?.role === 'tutor' ? completedCount(c) : undefined;
          return (
            <li key={lines[i].key} className="border-b border-[#edf2f7] px-4 py-2 last:border-b-0">
              <StudyHistoryRow line={lines[i]} count={count} note={e.source === 'keptHere' ? t('study.keptHere') : undefined}
                done={e.record.personCompleted === false ? false : undefined} circleHref={c ? links.circle(c.id, c.role, book.book.key) ?? undefined : undefined} circleTitle={c?.title}
                cells={(c ? circleSections(book, c, e.counted) : e.recordOf ? recordSections(book, e.recordOf) : []).map(x => ({ ...x, href: links.section(x.id, c?.id ?? e.recordOf?.circleId) }))} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
