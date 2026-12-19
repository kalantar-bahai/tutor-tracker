'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, useSyncExternalStore, useTransition } from 'react';
import { useTranslations } from 'next-intl';
import { saveGatheringAction, type SaveResult } from '@/app/actions';
import type { Circle, Gathering } from '@/lib/clusterNotebook/types';
import { firstUnit, people, toggled } from '@/lib/gatheringForm';
import AddNote from './AddNote';
import Card from './Card';
import { Hint } from './Page';

const noChanges = () => () => {};
function localToday(): string {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

/** Records a new gathering, or edits `gathering`. A failed save keeps everything that was entered. */
export default function GatheringForm({ circle, gathering }: { circle: Circle; gathering?: Gathering }) {
  const t = useTranslations('record');
  const problems = useTranslations('problem');
  const router = useRouter();
  // The phone's own day, known only in the browser: the server may already be on tomorrow's date.
  const today = useSyncExternalStore(noChanges, localToday, () => '');
  const [chosenDate, setDate] = useState<string | null>(gathering?.date ?? null);
  const date = chosenDate ?? today;
  const [came, setCame] = useState<string[]>(gathering?.attendees.map(p => p.id) ?? []);
  const [sections, setSections] = useState<string[]>(gathering?.sectionIds ?? []);
  const before = gathering?.otherStudiedSectionIds ?? circle.studiedSectionIds;
  const { units } = circle.book;
  const [unitId, setUnitId] = useState(() => firstUnit(units, sections, before)?.id);
  const unit = units.find(u => u.id === unitId);
  const [note, setNote] = useState(gathering?.note ?? '');
  const [problem, setProblem] = useState<SaveResult>(null);
  const [saving, startSaving] = useTransition();
  // A note about a participant is saved on its own, so one still open would be lost on leaving.
  const personNote = useRef<HTMLTextAreaElement>(null);
  const [noteUnsaved, setNoteUnsaved] = useState(false);
  // One key per gathering, kept for retries, so a retry after a lost connection can't record it twice.
  const clientKey = useRef<string | null>(null);

  const canEdit = gathering?.canEdit ?? true;
  const locked = !canEdit || saving;
  const everyone = people(circle.roster, gathering?.attendees ?? []);
  const missing = !date ? t('needDate') : came.length === 0 ? t('needPeople') : null;

  function save() {
    setProblem(null);
    if (personNote.current?.value.trim()) {
      setNoteUnsaved(true);
      personNote.current.focus();
      return;
    }
    clientKey.current ??= crypto.randomUUID();
    const input = {
      id: gathering?.id ?? null, version: gathering?.version ?? null,
      circleId: circle.id, date, attendeeIds: came, sectionIds: sections, note, clientKey: clientKey.current,
    };
    startSaving(async () => {
      const result = await saveGatheringAction(input).catch((): SaveResult => 'failed');
      if (result) setProblem(result);
      else router.push('/?saved=1');
    });
  }

  return (
    <>
      {!canEdit && <Card><p className="p-4 text-[15px]">{t('cannotEdit')}</p></Card>}
      <Card>
        <div className="flex flex-col gap-[6px] px-4 py-3">
          <label htmlFor="date" className="text-[13px] text-[#4a5568]">{t('date')}</label>
          <input id="date" type="date" required max={today || undefined} value={date} disabled={locked}
            onChange={e => setDate(e.target.value)} className="field h-11" />
        </div>
      </Card>

      <Card title={t('whoCame', { came: came.length, total: everyone.length })}>
        {everyone.map(p => (
          <label key={p.id} className="flex min-h-11 items-center gap-3 border-b border-[#edf2f7] px-4 py-1 text-[15px]">
            <input type="checkbox" checked={came.includes(p.id)} disabled={locked} onChange={() => setCame(toggled(came, p.id))}
              className="h-[22px] w-[22px] shrink-0 accent-[#2c5282]" />
            <span className="flex-1">{p.displayName}</span>
            <span className="text-xs text-[#4a5568]">{[p.role === 'tutor' && t('tutor'), p.left && t('leftCircle')].filter(Boolean).join(' · ')}</span>
          </label>
        ))}
        <div className="px-4 py-[10px]"><Hint>{t('someoneNew')}</Hint></div>
      </Card>

      <Card title={t('sectionsStudied')}>
        {!unit ? <p className="p-4 text-[15px]">{t('notSetUp')}</p> : (
          <div className="flex flex-col gap-[10px] px-4 py-3">
            <div className="flex gap-2" role="group" aria-label={t('unitChoice')}>
              {units.map(u => (
                <button key={u.id} type="button" aria-pressed={u.id === unit.id} onClick={() => setUnitId(u.id)} className="choice h-11 flex-1 rounded-lg">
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
                    aria-label={t(studied ? 'sectionBefore' : 'section', { section: s.number })}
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
          <textarea id="note" rows={3} value={note} disabled={locked} onChange={e => setNote(e.target.value)} className="field py-[10px]" />
          <div className="pt-1">
            <AddNote people={everyone.filter(p => p.role === 'participant')} circleId={circle.id} label={t('personNote')}
              textRef={personNote} unsaved={noteUnsaved} onClose={() => setNoteUnsaved(false)} />
          </div>
        </div>
      </Card>

      {canEdit && (
        <div className="flex flex-col gap-2">
          {problem && <p role="alert" className="text-sm text-[#9b2c2c]">{t('notSaved')} {problems(problem)}</p>}
          {missing && date !== '' && <Hint>{missing}</Hint>}
          <button type="button" className="btn-primary h-12 w-full text-base" disabled={saving || missing !== null} onClick={save}>
            {saving ? t('saving') : t('save')}
          </button>
          <Hint>{t('savedHere')}</Hint>
        </div>
      )}
    </>
  );

  function u(number: number, title: string | null) {
    return title ? t('unitTitle', { unit: number, title }) : t('unit', { unit: number });
  }
}
