'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { setMySectionNoteAction, type SaveResult } from '@/app/actions';

/** How long typing must pause before the note saves. */
export const SAVE_AFTER_MS = 1000;

type Status = 'idle' | 'saving' | 'saved' | 'deleted' | 'failed';

/**
 * The caller's own note on a section, which only they see. It saves as they type (after a pause) and when they leave
 * the box. One save at a time: text typed meanwhile goes in the next, so an older text never lands after a newer one.
 * Clearing the box deletes the note.
 */
export default function MyNote({ sectionId, initial }: { sectionId: string; initial: string }) {
  const t = useTranslations('study');
  const [text, setText] = useState(initial);
  const [status, setStatus] = useState<Status>('idle');
  const latest = useRef(initial);
  const saved = useRef(initial);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function save() {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    if (busy.current || latest.current === saved.current) return;
    busy.current = true;
    const sending = latest.current;
    setStatus('saving');
    const problem = await setMySectionNoteAction({ sectionId, text: sending }).catch((): SaveResult => 'failed');
    busy.current = false;
    if (problem) {
      setStatus('failed');
      return;
    }
    saved.current = sending;
    if (latest.current !== sending) return void save();
    setStatus(sending.trim() ? 'saved' : 'deleted');
  }

  // Leaving the page: what was typed since the last save goes now.
  useEffect(() => () => void save(), []); // eslint-disable-line react-hooks/exhaustive-deps

  function change(value: string) {
    setText(value);
    latest.current = value;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(), SAVE_AFTER_MS);
  }

  // In the section's one Notes card (#111), at its top: no card of its own.
  return (
    <div className="flex flex-col gap-2 border-b border-[#edf2f7] px-4 py-3">
      <span className="text-xs text-[#4a5568]">{t('yourNotes')}</span>
      <textarea aria-label={t('noteLabel')} value={text} placeholder={t('notePlaceholder')}
        onChange={e => change(e.target.value)} onBlur={() => void save()}
        className="field min-h-[110px] resize-y p-[10px] text-base" />
      <p role="status" className={`text-[13px] ${status === 'failed' ? 'text-[#c53030]' : 'text-[#4a5568]'}`}>
        {status === 'saving' ? t('noteSaving') : status === 'saved' ? t('noteSaved') : status === 'deleted' ? t('noteDeleted')
          : status === 'failed' ? t('noteNotSaved') : ''}
      </p>
      <p className="text-[13px] text-[#4a5568]">{t('onlyYou')}</p>
    </div>
  );
}
