'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { deleteGatheringAction, saveGatheringAction, type SaveResult } from '@/app/actions';
import type { Circle, Gathering } from '@/lib/clusterNotebook/types';
import { firstUnit, offeredUnits, people, toggled } from '@/lib/gatheringForm';
import AddNote from './AddNote';
import Card from './Card';
import { Hint } from './Page';
import SrpMarks from './SrpMarks';
import { useText } from './useText';

const noChanges = () => () => {};
function localToday(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

/** Records a new gathering, or edits `gathering`. A failed save keeps everything that was entered. */
export default function GatheringForm({ circle, gathering }: { circle: Circle; gathering?: Gathering }) {
  const t = useTranslations('record');
  const problems = useTranslations('problem');
  const text = useText();
  const router = useRouter();
  // The phone's own day, known only in the browser: the server may already be on tomorrow's date.
  const today = useSyncExternalStore(noChanges, localToday, () => '');
  const [chosenDate, setDate] = useState<string | null>(gathering?.date ?? null);
  const date = chosenDate ?? today;
  const [came, setCame] = useState<string[]>(gathering?.attendees.map(p => p.attendeeKey) ?? []);
  const [sections, setSections] = useState<string[]>(gathering?.sections.map(s => s.id) ?? []);
  const before = gathering?.otherStudiedSectionIds ?? circle.studiedSectionIds;
  const units = offeredUnits(circle.sections, gathering?.sections ?? []);
  const [unitNumber, setUnitNumber] = useState(() => firstUnit(units, sections, before)?.number);
  const unit = units.find(u => u.number === unitNumber);
  const [note, setNote] = useState(gathering?.note ?? '');
  const [problem, setProblem] = useState<SaveResult>(null);
  const [saving, startSaving] = useTransition();
  // A note about a participant is saved on its own, so one still open would be lost on leaving.
  const personNote = useRef<HTMLTextAreaElement>(null);
  const [noteUnsaved, setNoteUnsaved] = useState(false);
  // One key per gathering, kept for retries, so a retry after a lost connection can't record it twice.
  const clientKey = useRef<string | null>(null);

  const canEdit = gathering ? gathering.canEdit : circle.canRecord;
  const locked = !canEdit || saving;
  const everyone = people(circle.roster, gathering?.attendees ?? []);
  // Names as they were when NOT_ON_ROSTER came back, so that someone ticked whose key went stale can still be named.
  const [names, setNames] = useState<Record<string, string>>({});
  // Ticked keys still on the form; after NOT_ON_ROSTER reloads the roster, the others need ticking again.
  const ticked = came.filter(k => everyone.some(p => p.attendeeKey === k));
  const untick = came.filter(k => !ticked.includes(k)).map(k => names[k] ?? '?');
  const [deleting, setDeleting] = useState(false);
  // Notes are kept about people cluster-notebook holds.
  const noteable = everyone.flatMap(p => (p.role === 'participant' && p.individualId ? [{ id: p.individualId, displayName: p.displayName }] : []));
  const missing = !date ? t('needDate') : ticked.length === 0 ? t('needPeople') : null;

  function save() {
    setProblem(null);
    if (personNote.current?.value.trim()) {
      setNoteUnsaved(true);
      personNote.current.focus();
      return;
    }
    clientKey.current ??= crypto.randomUUID();
    setCame(ticked);
    const input = {
      id: gathering?.id ?? null, version: gathering?.version ?? null,
      circleId: circle.id, date, attendeeKeys: ticked, sectionIds: sections, note, clientKey: clientKey.current,
    };
    startSaving(async () => {
      const result = await saveGatheringAction(input).catch((): SaveResult => 'failed');
      if (!result) return router.push(`/circles/${encodeURIComponent(circle.id)}?saved=1`);
      setProblem(result);
      // The roster changed since the form was opened: load it again, keeping what was entered.
      if (result === 'notOnRoster') {
        setNames(Object.fromEntries(everyone.map(p => [p.attendeeKey, p.displayName])));
        router.refresh();
      }
    });
  }

  /** After STALE: load the co-tutor's version (its number too), keeping what was entered, so saving replaces theirs. */
  function keepMine() {
    setProblem(null);
    startSaving(() => router.refresh());
  }

  function remove() {
    if (!gathering) return;
    setProblem(null);
    startSaving(async () => {
      const result = await deleteGatheringAction({ id: gathering.id, version: gathering.version }).catch((): SaveResult => 'failed');
      if (!result) return router.push(`/circles/${encodeURIComponent(circle.id)}?deleted=1`);
      setDeleting(false);
      setProblem(result);
    });
  }

  return (
    <>
      {!canEdit && <Card><p className="p-4 text-[15px]">{t(gathering ? 'cannotEdit' : 'cannotRecord')}</p></Card>}
      <Card>
        <div className="flex flex-col gap-[6px] px-4 py-3">
          <label htmlFor="date" className="text-[13px] text-[#4a5568]">{t('date')}</label>
          <input id="date" type="date" required max={today || undefined} value={date} disabled={locked}
            onChange={e => setDate(e.target.value)} className="field h-11" />
        </div>
      </Card>

      <Card title={t('whoCame', { came: ticked.length, total: everyone.length })}>
        {everyone.map(p => (
          <label key={p.attendeeKey} className="flex min-h-11 items-center gap-3 border-b border-[#edf2f7] px-4 py-1 text-[15px]">
            <input type="checkbox" checked={ticked.includes(p.attendeeKey)} disabled={locked} onChange={() => setCame(toggled(ticked, p.attendeeKey))}
              className="h-[22px] w-[22px] shrink-0 accent-[#2c5282]" />
            <span className="flex-1">{p.displayName}<SrpMarks inSrp={p.inSrp} possibleMatch={p.possibleMatch} /></span>
            <span className="text-xs text-[#4a5568]">{[p.role === 'tutor' && t('tutor'), p.offRoster && t('offRoster')].filter(Boolean).join(' · ')}</span>
          </label>
        ))}
        {(gathering?.attendeesOthers ?? circle.rosterOthers) > 0 && (
          <p className="border-b border-[#edf2f7] px-4 py-3 text-[13px] text-[#4a5568]">
            {t(gathering ? 'othersCame' : 'othersOnRoster', { count: gathering?.attendeesOthers ?? circle.rosterOthers })}
          </p>
        )}
        <div className="px-4 py-[10px]"><Hint>{t('someoneNew')}</Hint></div>
      </Card>

      <Card title={t('sectionsStudied', { book: text.covers(circle) })}>
        {!unit ? <p className="p-4 text-[15px]">{t(circle.book ? 'notSetUp' : 'noBook')}</p> : (
          <div className="flex flex-col gap-[10px] px-4 py-3">
            <div className="flex gap-2" role="group" aria-label={t('unitChoice')}>
              {units.length > 1 && units.map(u => (
                <button key={u.number} type="button" aria-pressed={u.number === unit.number} onClick={() => setUnitNumber(u.number)} className="choice h-11 flex-1 rounded-lg">
                  {t('unit', { unit: u.number })}
                </button>
              ))}
            </div>
            <span className="text-[13px] text-[#4a5568]">{t('tapSections', { unit: u(unit.number, unit.title) })}</span>
            <div className="grid grid-cols-6 gap-[6px]" role="group" aria-label={t('unit', { unit: unit.number })}>
              {unit.sections.map(s => {
                const on = sections.includes(s.id);
                const studied = before.includes(s.id);
                return (
                  <button key={s.id} type="button" aria-pressed={on} disabled={locked} onClick={() => setSections(toggled(sections, s.id))}
                    aria-label={t(s.retired ? 'sectionRetired' : studied ? 'sectionBefore' : 'section', { section: s.number })}
                    className={`cell h-11 rounded-lg text-[15px] ${on ? 'cell-on' : studied ? 'cell-before' : ''}`}>
                    {s.number}
                  </button>
                );
              })}
            </div>
            <div className="legend" aria-hidden="true">
              <span><i className="cell cell-on" />{t('legendToday')}</span>
              <span><i className="cell cell-before" />{t('legendBefore')}</span>
              <span><i className="cell" />{t('legendNot')}</span>
            </div>
          </div>
        )}
      </Card>

      <Card>
        <div className="flex flex-col gap-[6px] px-4 py-3">
          <label htmlFor="note" className="text-[13px] text-[#4a5568]">{t('note')}</label>
          <textarea id="note" aria-describedby="note-who" rows={3} value={note} disabled={locked} onChange={e => setNote(e.target.value)} className="field py-[10px]" />
          <p id="note-who" className="text-[13px] text-[#4a5568]">{t('noteWhoSees')}</p>
          <div className="pt-1">
            {circle.canAddNote && (
              <AddNote people={noteable} circleId={circle.id} label={t('personNote')}
                textRef={personNote} unsaved={noteUnsaved} onClose={() => setNoteUnsaved(false)} />
            )}
          </div>
        </div>
      </Card>

      {canEdit && (
        <div className="flex flex-col gap-2">
          {problem === 'stale' ? (
            <div role="alert" className="flex flex-col gap-2 rounded-lg border border-[#feb2b2] bg-[#fff5f5] px-4 py-3 text-sm text-[#9b2c2c]">
              <p>{t('stale')}</p>
              <button type="button" className="btn-secondary h-11" onClick={() => window.location.reload()}>{t('staleTheirs')}</button>
              <button type="button" className="btn-secondary h-11" onClick={keepMine}>{t('staleMine')}</button>
            </div>
          ) : problem === 'notOnRoster' ? (
            <p role="alert" className="text-sm text-[#9b2c2c]">
              {t('notSaved')} {untick.length ? t('tickAgain', { names: untick.join(', ') }) : problems(problem)}
            </p>
          ) : problem && <p role="alert" className="text-sm text-[#9b2c2c]">{t('notSaved')} {problems(problem)}</p>}
          {missing && date !== '' && <Hint>{missing}</Hint>}
          <button type="button" className="btn-primary h-12 w-full text-base" disabled={saving || missing !== null} onClick={save}>
            {saving ? t('saving') : t('save')}
          </button>
          <Hint>{t('savedHere')}</Hint>
        </div>
      )}

      {gathering?.canDelete && (
        <div className="flex flex-col gap-2 pt-2">
          {deleting ? (
            <>
              <p className="text-sm">{t('deleteSure')}</p>
              <div className="flex gap-2">
                <button type="button" className="btn-danger h-11 flex-1" disabled={saving} onClick={remove}>{t('deleteYes')}</button>
                <button type="button" className="btn-secondary h-11 flex-1" disabled={saving} onClick={() => setDeleting(false)}>{t('deleteNo')}</button>
              </div>
            </>
          ) : (
            <button type="button" className="btn-secondary h-11 w-full" disabled={saving} onClick={() => setDeleting(true)}>{t('delete')}</button>
          )}
        </div>
      )}
    </>
  );

  function u(number: number, title: string | null) {
    return title ? t('unitTitle', { unit: number, title }) : t('unit', { unit: number });
  }
}
