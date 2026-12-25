'use client';

import {
  ActivityUiProvider, AddPersonScreen, facilitatorWords, participantWords, RemoveButton, removeLabel, type ActivityRole,
} from '@kalantar-bahai/activity-ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createContext, useContext, useState, useTransition, type ReactNode } from 'react';
import { sendChange } from '@/lib/activityClient';
import type { CircleMember, CircleRosters } from '@/lib/clusterNotebook/types';
import type { Problem } from '@/lib/problem';
import { useTutorActivityUi } from './ActivitySlots';
import Card from './Card';
import DismissStart from './DismissStart';

const TUTORS = facilitatorWords('sc');
const PARTICIPANTS = participantWords('sc');

// Changing who is on a circle, on the circle page itself (#59): "+ Add" opens the activity screens' person search in
// place of the page, a "−" on a roster row takes them off, and the changes still waiting for SRP show above the roster.
// cluster-notebook decides who may do which (its rosters' canAdd and canRemove); the page is read again after each.

type Changing = {
  rosters: CircleRosters;
  busy: boolean;
  problem: Problem | null;
  add: (role: ActivityRole) => void;
  /** Whether cluster-notebook lets the caller take this person off, in this role. */
  canRemove: (m: CircleMember) => boolean;
  remove: (m: CircleMember) => void;
};

const Context = createContext<Changing | null>(null);
/** Null where the caller may not change who is on the circle: nothing to add or take off is shown. */
export const useCircleChanging = () => useContext(Context);

const roleOf = (m: CircleMember): ActivityRole => (m.role === 'tutor' ? 'FACILITATOR' : 'PARTICIPANT');

/**
 * Around the circle page's content when the caller may change its people. While adding, the person search takes the
 * page's place (back returns to it); a tap adds them and the page is read again.
 */
export function CircleChanging({ rosters, placeId, clusterName, children }: {
  rosters: CircleRosters; placeId: string; clusterName: string | null; children: ReactNode;
}) {
  const t = useTranslations();
  const router = useRouter();
  const ui = useTutorActivityUi();
  const [adding, setAdding] = useState<ActivityRole | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, startTransition] = useTransition();
  // The circle's place, for the person search: a tutor's search is of its whole cluster, and Add person makes someone
  // in it. Its name isn't shown there.
  const owner = { place: placeId, name: '', cluster: clusterName ?? '' };

  const change = async (action: 'add' | 'remove', individualId: string, role: ActivityRole) => {
    const refused = await sendChange({ place: placeId, action, activityId: rosters.id, individualId, role });
    if (!refused) router.refresh();
    return refused;
  };
  const removable = new Set([
    ...rosters.tutors.people.filter(p => p.canRemove && p.individualId).map(p => `FACILITATOR:${p.individualId}`),
    ...rosters.participants.people.filter(p => p.canRemove && p.individualId).map(p => `PARTICIPANT:${p.individualId}`),
  ]);
  const value: Changing = {
    rosters, busy, problem,
    add: role => { setProblem(null); setAdding(role); },
    canRemove: m => m.individualId !== null && removable.has(`${roleOf(m)}:${m.individualId}`),
    remove: m => startTransition(async () => {
      setProblem(null);
      setProblem(await change('remove', m.individualId!, roleOf(m)));
    }),
  };

  if (adding) {
    const current = (adding === 'FACILITATOR' ? rosters.tutors : rosters.participants).people;
    return (
      <ActivityUiProvider value={ui}>
        <AddPersonScreen owner={owner} role={adding} code="sc" title={rosters.title} allowNew={rosters.canAddNew} busy={busy}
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
  return <ActivityUiProvider value={ui}><Context.Provider value={value}>{children}</Context.Provider></ActivityUiProvider>;
}

/** The changes still waiting for SRP, and those it refused or failed until dismissed; then why the last change wasn't taken. */
export function CircleChangeRows() {
  const t = useTranslations();
  const changing = useCircleChanging();
  if (!changing) return null;
  const { rosters, problem } = changing;
  return (
    <>
      {rosters.changes.length > 0 && (
        <Card>
          {rosters.changes.map(c => (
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
    </>
  );
}

/** "+ Add" in the roster card's header: a participant. */
export function AddParticipant() {
  const t = useTranslations('starts');
  const changing = useCircleChanging();
  if (!changing?.rosters.canAdd) return null;
  return (
    <button type="button" aria-label={`Add ${PARTICIPANTS.a}`} disabled={changing.busy} onClick={() => changing.add('PARTICIPANT')}
      className="flex min-h-11 items-center px-4 text-[13px] font-semibold text-[#2c5282]">
      {t('add')}
    </button>
  );
}

/** At the end of the roster card: tutors are added rarely, so quietly. */
export function AddTutor() {
  const t = useTranslations('circle');
  const changing = useCircleChanging();
  if (!changing?.rosters.canAdd) return null;
  return (
    <button type="button" disabled={changing.busy} onClick={() => changing.add('FACILITATOR')}
      className="flex min-h-11 w-full items-center border-t border-[#edf2f7] px-4 text-left text-[13px] font-semibold text-[#2c5282]">
      {t('addTutor', { tutor: TUTORS.a })}
    </button>
  );
}

/** The "−" beside a roster row, for whoever cluster-notebook lets the caller take off: one tap, then the page is read again. */
export function RowRemove({ member }: { member: CircleMember }) {
  const changing = useCircleChanging();
  if (!changing?.canRemove(member)) return null;
  return (
    <span className="shrink-0 pr-2">
      <RemoveButton label={removeLabel(member.displayName, member.role === 'tutor' ? 'facilitator' : 'participant', 'sc')}
        disabled={changing.busy} onClick={() => changing.remove(member)} />
    </span>
  );
}
