'use client';

import {
  ActivityUiProvider, AddPersonScreen, facilitatorWords, participantWords, RosterPeople, type ActivityRole,
} from '@kalantar-bahai/activity-ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { sendChange } from '@/lib/activityClient';
import type { CircleRosters } from '@/lib/clusterNotebook/types';
import type { Problem } from '@/lib/problem';
import { useTutorActivityUi } from './ActivitySlots';
import AppHeader from './AppHeader';
import Card from './Card';
import DismissStart from './DismissStart';
import Page, { Hint } from './Page';

const TUTORS = facilitatorWords('sc');
const PARTICIPANTS = participantWords('sc');

/**
 * Who is on a circle, for its tutor to change (#42 step 2): its tutors and participants with the activity screens'
 * "−" where cluster-notebook says they may take someone off, and "+ Add" (the screens' person search) when they may add.
 * A change waits for SRP: it shows above the lists until SRP has it, and the page is read again after each one.
 */
export default function CirclePeople({ circle, placeId, clusterName, back }: { circle: CircleRosters; placeId: string; clusterName: string | null; back: string }) {
  const t = useTranslations();
  const router = useRouter();
  const ui = useTutorActivityUi();
  const [adding, setAdding] = useState<ActivityRole | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, startTransition] = useTransition();
  // The circle's place, for the person search: a tutor's search is of its whole cluster, and Add person makes someone
  // in it. Its name isn't shown here.
  const owner = { place: placeId, name: '', cluster: clusterName ?? '' };

  const change = async (action: 'add' | 'remove', individualId: string, role: ActivityRole) => {
    const refused = await sendChange({ place: placeId, action, activityId: circle.id, individualId, role });
    if (!refused) router.refresh();
    return refused;
  };
  const remove = (role: ActivityRole) => (individualId: string) => startTransition(async () => {
    setProblem(null);
    setProblem(await change('remove', individualId, role));
  });

  if (adding) {
    const current = (adding === 'FACILITATOR' ? circle.tutors : circle.participants).people;
    return (
      <ActivityUiProvider value={ui}>
        <AddPersonScreen owner={owner} role={adding} code="sc" title={circle.title} allowNew={circle.canAddNew} busy={busy}
          currentIds={current.flatMap(p => (p.individualId ? [p.individualId] : []))}
          onCancel={() => setAdding(null)}
          onAdd={async id => {
            const refused = await change('add', id, adding);
            if (refused) return { error: t(`problem.${refused}`) };
            setAdding(null);
            return null;
          }} />
      </ActivityUiProvider>
    );
  }

  const addButton = (role: ActivityRole, label: string) => circle.canAdd && (
    <button type="button" aria-label={label} onClick={() => { setProblem(null); setAdding(role); }}
      className="flex min-h-11 items-center px-4 text-[13px] font-semibold text-[#2c5282]">
      {t('starts.add')}
    </button>
  );
  return (
    <ActivityUiProvider value={ui}>
      <AppHeader title={circle.title} subtitle={t('people.subtitle')} back={back} />
      <Page>
        {circle.changes.length > 0 && (
          <Card>
            {circle.changes.map(c => (
              <div key={c.id} className="flex flex-col gap-1 border-b border-[#edf2f7] px-4 py-[14px] last:border-b-0">
                <span id={`change-${c.id}`} role={c.status === 'waiting' ? 'status' : undefined} className="text-[15px]">
                  {t(`people.${c.status}`, { summary: c.summary })}
                </span>
                {c.status !== 'waiting' && <DismissStart id={c.id} describedBy={`change-${c.id}`} />}
              </div>
            ))}
          </Card>
        )}
        {problem && <p role="alert" className="text-sm text-[#9b2c2c]">{t(`problem.${problem}`)}</p>}
        <Card title={TUTORS.Many} action={addButton('FACILITATOR', `Add ${TUTORS.a}`)}>
          <div className="px-4 py-2">
            <RosterPeople roster={circle.tutors} role="facilitator" code="sc" onRemove={busy ? undefined : remove('FACILITATOR')} />
          </div>
        </Card>
        <Card title={PARTICIPANTS.Many} action={addButton('PARTICIPANT', `Add ${PARTICIPANTS.a}`)}>
          <div className="px-4 py-2">
            <RosterPeople roster={circle.participants} role="participant" code="sc" onRemove={busy ? undefined : remove('PARTICIPANT')} />
          </div>
        </Card>
        <Hint>{t('people.fromSrp')}</Hint>
      </Page>
    </ActivityUiProvider>
  );
}
