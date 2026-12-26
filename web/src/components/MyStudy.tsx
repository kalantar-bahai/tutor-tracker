import { ActivityRecordRow, activityLines, DATE_NOT_RECORDED, formatActivityDate, HISTORY_WORDS } from '@kalantar-bahai/activity-ui';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import MyStudyCheck from './MyStudyCheck';
import type { MySectionNote, MyStudy, MyStudyBook, MyStudyCircle, MyStudySection, StudyRecord } from '@/lib/clusterNotebook/types';
import { bookHistory, bookLabel, countOf, nowOn, type BookCount } from '@/lib/myStudy';
import { unitsOf } from '@/lib/sections';
import Card from './Card';
import { useText } from './useText';

/** A book of My study, opened below the tiles (#87): in the address, so Back closes it and a link reopens it. */
export const bookHref = (key: string) => `/?tab=study&book=${encodeURIComponent(key)}` as const;
/** My study with no book open. */
export const STUDY_HREF = '/?tab=study';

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
export function AllBooks({ study, chosen = null, check = false }: { study: MyStudy; chosen?: string | null; check?: boolean }) {
  const t = useTranslations('study');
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
              book: text.heading({ title: '', book: b.book, unitNumber: null }), state: count.state, studied: count.studied, total: count.total, now: now ?? 'none',
            });
            const open = b.book.key === chosen;
            return (
              <li key={b.book.key} className="relative">
                <Link href={open ? STUDY_HREF : bookHref(b.book.key)} scroll={false} aria-label={label} title={label}
                  aria-current={open ? 'true' : undefined}
                  style={count.state === 'part' ? {
                    background: `linear-gradient(to top, #2c5282 ${count.percent}%, #ebf4ff 0)`, color: count.percent >= 50 ? 'white' : '#1a365d',
                  } : undefined}
                  className={`flex h-11 items-center justify-center rounded-[8px] border text-[13px] font-bold ${SQUARE[count.state]} ${open ? 'ring-2 ring-[#2b6cb0] ring-offset-2' : ''}`}>
                  {bookLabel(b.book)}
                </Link>
                {now && <span aria-hidden="true" className={`pointer-events-none absolute -right-[3px] -top-[3px] h-[9px] w-[9px] rounded-full border-[1.5px] border-white ${NOW_DOT[now]}`} />}
              </li>
            );
          })}
        </ul>
        <div className="legend" aria-hidden="true">
          <span><i className="cell" style={{ background: '#2c5282', borderColor: '#2c5282' }} />{t('legendDone')}</span>
          <span><i className="cell" style={{ background: 'linear-gradient(to top, #2c5282 50%, #ebf4ff 0)', borderColor: '#2c5282' }} />{t('legendPart')}</span>
          <span><i className="cell" style={{ background: '#edf2f7', borderColor: '#e2e8f0' }} />{t('legendNone')}</span>
          {[...nows.values()].includes('studying') && <span><i className={`inline-block h-[9px] w-[9px] rounded-full ${NOW_DOT.studying}`} />{t('legendStudyingNow')}</span>}
          {[...nows.values()].includes('tutoring') && <span><i className={`inline-block h-[9px] w-[9px] rounded-full ${NOW_DOT.tutoring}`} />{t('legendTutoringNow')}</span>}
        </div>
      </div>
      {/* What their SRP record has that matches none of the books (Q35 C): one quiet row each, by SRP's name, with no
          heading (owner's Q287); it counts nothing and opens nothing. */}
      {study.unmatched.map((r, i) => (
        <div key={`unmatched-${i}`} className="flex flex-col gap-1 border-t border-[#edf2f7] px-4 py-3">
          <span className="text-[15px] font-semibold">{r.studyItem}</span>
          <span className="text-[13px] text-[#4a5568]">{unmatchedState(r)}</span>
        </div>
      ))}
      {/* Their own SRP record, checked when My study opens (Q35 B): what it finds joins the books above. */}
      {check && <MyStudyCheck />}
    </Card>
  );
}

/** "completed May 2025", "completed", or "not completed", in the history's own words (activity-ui). */
const unmatchedState = (r: StudyRecord) => !r.completed ? HISTORY_WORDS.notCompleted
  : r.endedOn ? `${HISTORY_WORDS.completed} ${formatActivityDate(r.endedOn, r.endedOnPrecision ?? undefined)}` : HISTORY_WORDS.completed;

/** A book opened below the squares (#87): its name with × to close it, its progress, its sections, and its history. */
export function BookPanel({ study, book }: { study: MyStudy; book: MyStudyBook }) {
  const t = useTranslations('study');
  const text = useText();
  const name = text.heading({ title: '', book: book.book, unitNumber: null });
  const count = countOf(book);
  return (
    <>
      <section aria-label={name} className="flex flex-col gap-2 rounded-[10px] border border-[#e2e8f0] bg-white py-2 pl-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[17px] font-semibold">{name}</h2>
          <Link href={STUDY_HREF} scroll={false} aria-label={t('closeBook', { book: name })}
            className="flex h-11 w-11 shrink-0 items-center justify-center text-[20px] text-[#4a5568]">×</Link>
        </div>
        {count.total > 0 && <span className="pr-4"><ProgressBar count={count} /></span>}
      </section>
      <BookSections book={book} notes={study.notes} />
      <BookHistory circles={study.circles} book={book} />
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

/**
 * "Started Sep 7, 2026", or "Jun 12, 2026 – Jun 14, 2026" once completed; a completed one with no end date in SRP says
 * so, never making one up (#72).
 */
export function useCircleDates() {
  const t = useTranslations('study');
  // History dates in activity-ui's one wording (formatActivityDate, #72 step A2): never a made-up day.
  // Each as precisely as SRP holds it (cn #657): "May 2025" for a month, never a made-up day.
  return (c: MyStudyCircle) => {
    const started = c.startedOn && t('started', { date: formatActivityDate(c.startedOn, c.startedOnPrecision ?? undefined) });
    if (c.completed && !c.completedOn) return [started, DATE_NOT_RECORDED].filter(Boolean).join(' · ');
    return c.completed && c.startedOn && c.completedOn
      ? t('dates', { from: formatActivityDate(c.startedOn, c.startedOnPrecision ?? undefined), to: formatActivityDate(c.completedOn, c.completedOnPrecision ?? undefined) })
      : started || null;
  };
}

/** Place, dates and tutors, on one line. */
export function CircleFacts({ circle }: { circle: MyStudyCircle }) {
  const t = useTranslations('study');
  const format = useFormatter();
  const dates = useCircleDates();
  const tutors = circle.tutors.map(x => x.displayName);
  return (
    <span className="text-[13px] text-[#4a5568]">
      {[circle.place, dates(circle), tutors.length ? t('tutors', { count: tutors.length, names: format.list(tutors) }) : t('noTutor')]
        .filter(Boolean).join(' · ')}
    </span>
  );
}

/** The book's sections by unit: dark where studied in any circle, ✎ where they have a note. */
export function BookSections({ book, notes }: { book: MyStudyBook; notes: MySectionNote[] }) {
  const t = useTranslations('study');
  const tProgress = useTranslations('progress');
  const noted = new Set(notes.filter(n => n.text.trim()).map(n => n.sectionId));
  const studied = new Set(book.sections.filter(s => s.studied).map(s => s.id));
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
                  <Link key={s.id} href={`/study/sections/${encodeURIComponent(s.id)}`}
                    aria-label={tProgress('sectionLabel', { section: s.number, studied: String(studied.has(s.id)), noted: String(noted.has(s.id)) })}
                    className={`cell h-9 rounded-md text-[13px] ${studied.has(s.id) ? 'cell-on' : ''}`}>
                    {s.number}
                    {noted.has(s.id) && <span aria-hidden="true" className="absolute -top-[2px] left-[2px] text-[10px]">✎</span>}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <div className="legend" aria-hidden="true">
            <span><i className="cell cell-on" />{tProgress('legendStudied')}</span>
            <span><i className="cell" /><span className="-ml-1 text-[11px]">✎</span>{t('yourNotes')}</span>
            <span><i className="cell" />{tProgress('legendNot')}</span>
          </div>
        </div>
      )}
    </Card>
  );
}

/**
 * Where and when they studied a section: "Studied in Winter Camp, Sun, Dec 20, 2026". One counted by a completed book
 * with no gathering (#72) reads the same, with that circle and its end date; "Studied" when no circle is known (owner's
 * Q38: no word of where the record comes from).
 */
export function StudiedWhen({ section }: { section: MyStudySection }) {
  const t = useTranslations('study');
  const text = useText();
  const { occasions, record } = section;
  const fromRecords = occasions.length === 0 && section.fromRecords;
  return (
    <Card>
      {occasions.length === 0 && !fromRecords && <p className="p-4 text-[15px]">{t('notStudied')}</p>}
      {fromRecords && (
        <p className="p-4 text-[15px]">
          {record?.circleTitle
            ? t('studiedIn', { role: record.role, circle: record.circleTitle, date: formatActivityDate(record.endedOn, record.endedOnPrecision ?? undefined) })
            : t('studiedOnly')}
        </p>
      )}
      {occasions.map((o, i) => (
        <p key={`${o.circleId}-${o.date}-${i}`} className="border-b border-[#edf2f7] px-4 py-3 text-[15px] last:border-b-0">
          {t('studiedIn', { role: o.role, circle: o.circleTitle, date: text.day(o.date) })}
        </p>
      ))}
    </Card>
  );
}

/**
 * Their circles for a book and its records, one list in activity-ui's history rows (#72 step A2): 🎓 tutored or 📖 took
 * part, the place, the book and dates, a tutor's "6 of 8 completed", and where a record comes from. A circle they can
 * see opens; one only taken part in, not completed, is grey.
 */
export function BookHistory({ circles, book }: { circles: MyStudyCircle[]; book: MyStudyBook }) {
  const t = useTranslations();
  const studyItem = (unit: number | null) => {
    const name = t('text.book', { book: book.book.number });
    return unit === null ? name : t('text.bookUnit', { book: name, unit });
  };
  const entries = bookHistory(circles, book, studyItem);
  const lines = activityLines(entries.map(e => e.record));
  // activityLines puts current ones first; keep each line with its entry.
  const ordered = [...entries.filter(e => e.record.current), ...entries.filter(e => !e.record.current)];
  return (
    <Card title={t('study.yourCircles')}>
      {ordered.length === 0 && <p className="p-4 text-[15px]">{t('study.noCircles')}</p>}
      <ul>
        {ordered.map((e, i) => {
          const c = e.circle;
          const count = c?.role === 'tutor' && c.participantsOnLastBook ? t('home.participantsCompleted', { completed: c.participantsCompleted ?? 0, total: c.participantsOnLastBook }) : undefined;
          return (
            <li key={lines[i].key} className="border-b border-[#edf2f7] px-4 py-2 last:border-b-0">
              <ActivityRecordRow line={lines[i]} count={count} note={e.source === 'keptHere' ? t('study.keptHere') : undefined}
                done={e.record.personCompleted === false ? false : undefined} href={c ? `/study/circles/${encodeURIComponent(c.id)}` : undefined} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
