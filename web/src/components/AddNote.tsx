'use client';

import { useId, useRef, useState, useTransition, type Ref } from 'react';
import { useTranslations } from 'next-intl';
import { addNoteAction, type SaveResult } from '@/app/actions';

/**
 * "Add a note" about one person, or about one chosen from `people`. A failed save keeps the text.
 * Inside a larger form: `textRef` is the open note's text box, `unsaved` asks for the note to be
 * saved or cancelled first, and `onClose` is called once it has been.
 */
export default function AddNote({ people, sectionId = null, circleId = null, label, textRef, unsaved = false, onClose }: {
  people: { id: string; displayName: string }[]; sectionId?: string | null; circleId?: string | null; label: string;
  textRef?: Ref<HTMLTextAreaElement>; unsaved?: boolean; onClose?: () => void;
}) {
  const t = useTranslations('note');
  const problems = useTranslations('problem');
  const id = useId();
  const [open, setOpen] = useState(false);
  const [personId, setPersonId] = useState(people.length === 1 ? people[0].id : '');
  const [text, setText] = useState('');
  const [result, setResult] = useState<SaveResult | 'saved'>(null);
  const [saving, startSaving] = useTransition();
  // One key per note, kept for retries, so a retry after a lost connection can't add it twice.
  const clientKey = useRef<string | null>(null);

  function close() {
    clientKey.current = null;
    setText('');
    setOpen(false);
    onClose?.();
  }

  function save() {
    clientKey.current ??= crypto.randomUUID();
    const input = { individualId: personId, sectionId, circleId, text, clientKey: clientKey.current };
    startSaving(async () => {
      const problem = await addNoteAction(input).catch((): SaveResult => 'failed');
      setResult(problem ?? 'saved');
      if (!problem) close();
      // An earlier try saved other text under this key: this text can be saved as a new note.
      if (problem === 'noteAlreadySaved') clientKey.current = null;
    });
  }

  return (
    <div className="flex flex-col gap-2">
      {open ? (
        <>
          {people.length > 1 && (
            <>
              <label htmlFor={`${id}-person`} className="text-[13px] text-[#4a5568]">{t('about')}</label>
              <select id={`${id}-person`} value={personId} disabled={saving} onChange={e => setPersonId(e.target.value)} className="field h-11">
                <option value="">{t('choosePerson')}</option>
                {people.map(p => <option key={p.id} value={p.id}>{p.displayName}</option>)}
              </select>
            </>
          )}
          <label htmlFor={`${id}-text`} className="text-[13px] text-[#4a5568]">{t('text')}</label>
          <textarea ref={textRef} id={`${id}-text`} rows={3} value={text} disabled={saving} onChange={e => setText(e.target.value)} className="field py-[10px]" />
          {unsaved && <p role="alert" className="text-sm text-[#9b2c2c]">{t('unsaved')}</p>}
          <div className="flex gap-2">
            <button type="button" className="btn-primary h-11 flex-1" disabled={saving || !personId || !text.trim()} onClick={save}>
              {saving ? t('saving') : t('save')}
            </button>
            <button type="button" className="btn-secondary h-11 flex-1" disabled={saving} onClick={() => { close(); setResult(null); }}>
              {t('cancel')}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="btn-secondary h-11 w-full" onClick={() => { setOpen(true); setResult(null); }}>{label}</button>
      )}
      {result === 'saved' && <p role="status" className="text-sm text-[#276749]">{t('saved')}</p>}
      {result && result !== 'saved' && <p role="alert" className="text-sm text-[#9b2c2c]">{t('notSaved')} {problems(result)}</p>}
    </div>
  );
}
