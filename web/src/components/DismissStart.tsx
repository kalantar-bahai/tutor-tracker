'use client';

import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { dismissCircleCreateAction } from '@/app/actions';
import type { Problem } from '@/lib/problem';

/** Dismiss on a refused or failed start: cluster-notebook stops showing it, and the card is read again. */
export default function DismissStart({ id, describedBy }: { id: string; describedBy: string }) {
  const t = useTranslations('starts');
  const problems = useTranslations('problem');
  const router = useRouter();
  const [busy, startTransition] = useTransition();
  const [problem, setProblem] = useState<Problem | null>(null);
  const dismiss = () => startTransition(async () => {
    setProblem(null);
    const result = await dismissCircleCreateAction(id);
    if (result) setProblem(result);
    else router.refresh();
  });
  return (
    <div className="flex flex-col items-start gap-1">
      <button type="button" onClick={dismiss} disabled={busy} aria-describedby={describedBy}
        className="h-11 rounded-[8px] border border-[#cbd5e0] bg-white px-4 text-sm font-semibold text-[#2c5282] disabled:opacity-60">
        {busy ? t('dismissing') : t('dismiss')}
      </button>
      {problem && <p role="alert" className="text-sm text-[#9b2c2c]">{t('notDismissed')} {problems(problem)}</p>}
    </div>
  );
}
