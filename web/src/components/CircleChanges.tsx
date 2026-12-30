'use client';

import {
  ActivityDatesFlow, activityDeleteLabel, activityDeleteNotice, ActivityUiProvider, AddPersonScreen, allowedActions, CompleteFlow, DeleteZone, deleteZoneCount,
  CurrentTick, editActions, ENDED_REMOVE_CONFIRM, EndedAddFlow, endedRemovable, endedRemoveChange, facilitatorWords, participantWords, RemoveButton, RemoveConfirm, removeLabel,
  rosterRemoveChange, SuspendFlow, type ActivityChangeBody, type ActivityRole, type RosterPerson,
} from '@kalantar-bahai/activity-ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createContext, useContext, useMemo, useState, useTransition, type ReactNode } from 'react';
import { deleteCircle, sendChange } from '@/lib/activityClient';
import { shownRosters } from '@/lib/waitingRoster';
import type { CircleMember, CircleRosters } from '@/lib/clusterNotebook/types';
import type { Problem } from '@/lib/problem';
import { useTutorActivityUi } from './ActivitySlots';
import Card from './Card';
import DismissStart from './DismissStart';
import SrpMarks from './SrpMarks';

const TUTORS = facilitatorWords('sc');
const PARTICIPANTS = participantWords('sc');

// Changing who is on a circle, on the circle page itself (#59): "+ Add" opens the activity screens' person search in
// place of the page, a "−" on a roster row takes them off, and the changes still waiting for SRP show above the roster.
// cluster-notebook decides who may do which (its rosters' canAdd and canRemove); the page is read again after each.
// An ended circle is edited the same way (#130, cn #764): "+ Add" opens activity-ui's add for a finished activity, a "−"
// asks once in its row, a tutor's Current is ticked, and "Change dates" opens its dates screen; each only as its kind
// is in changeKinds (activity-ui's editActions), as nucleus-assistant offers them.

/** What the completion guide shows (#60): the sections of the book each participant has recorded, as the roster card counts them. */
export type CircleGuide = { people: { key: string; name: string; inSrp: boolean; possibleMatch: boolean; studied: number | null }[]; total: number };

type Changing = {
  rosters: CircleRosters;
  busy: boolean;
  /** What cluster-notebook lets the caller do now (activity-ui's allowedActions): nothing more while an ending waits. */
  allowed: ReturnType<typeof allowedActions>;
  end: (how: 'complete' | 'suspend') => void;
  problem: Problem | null;
  add: (role: ActivityRole) => void;
  /** The edits cluster-notebook offers (#130): nothing while a delete waits. */
  edits: ReturnType<typeof editActions>;
  /** Whether cluster-notebook lets the caller take this person off, in this role. */
  canRemove: (m: CircleMember) => boolean;
  remove: (m: CircleMember) => void;
  /** Whether their "−" takes back a waiting add (activity-ui's rosterRemoveChange or endedRemoveChange): at once, unasked. */
  cancels: (m: CircleMember) => boolean;
  /** Whose "−" on an ended circle is asking "Remove …?" in its row (#130), by attendeeKey. */
  asking: string | null;
  ask: (m: CircleMember | null) => void;
  /** Their person on the rosters as shown, for a tutor's Current tick (#130). */
  person: (m: CircleMember) => RosterPerson | null;
  markCurrent: (m: CircleMember, current: boolean) => void;
  editDates: () => void;
};

const NONE = { endedAdd: false, endedRemove: false, endedCurrent: false, dates: false, endDate: false, itemDates: false, itemFacilitator: false };

const Context = createContext<Changing | null>(null);
/** Null where the caller may not change who is on the circle: nothing to add or take off is shown. */
export const useCircleChanging = () => useContext(Context);

const roleOf = (m: CircleMember): ActivityRole => (m.role === 'tutor' ? 'FACILITATOR' : 'PARTICIPANT');

/**
 * Around the circle page's content when the caller may change its people. While adding, the person search takes the
 * page's place (back returns to it); a tap adds them and the page is read again.
 */
export function CircleChanging({ rosters, placeId, clusterName, guide, children }: {
  rosters: CircleRosters; placeId: string; clusterName: string | null; guide: CircleGuide; children: ReactNode;
}) {
  const t = useTranslations();
  const router = useRouter();
  const tutorUi = useTutorActivityUi();
  // The ending screens' guide slot: what this app knows each participant studied (owner's Q31: a guide, not a requirement).
  const ui = useMemo(() => ({ ...tutorUi, CompletionGuide: () => <CompletionGuide guide={guide} /> }), [tutorUi, guide]);
  const [adding, setAdding] = useState<ActivityRole | null>(null);
  const [ending, setEnding] = useState<'complete' | 'suspend' | null>(null);
  const [dating, setDating] = useState(false);
  const [asking, setAsking] = useState<string | null>(null);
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
  // Sent as the activity screens build it; refused, it stays on the screen in this app's words.
  const send = async (body: ActivityChangeBody) => {
    const refused = await sendChange(body);
    if (refused) return t(`problem.${refused}`);
    router.refresh();
    return null;
  };
  // An edit from the page itself (#130): refused, it is said under the changes, as a removal's is.
  const edit = (body: ActivityChangeBody) => startTransition(async () => {
    setProblem(null);
    const refused = await sendChange(body);
    setProblem(refused);
    if (!refused) router.refresh();
  });
  // Who has a "−": cluster-notebook's canRemove, and on a waiting add, while it can still be taken back (PENDING, #122).
  const shown = shownRosters(rosters);
  const removable = new Set([
    ...shown.tutors.people.filter(p => p.canRemove && p.individualId).map(p => `FACILITATOR:${p.individualId}`),
    ...shown.participants.people.filter(p => p.canRemove && p.individualId).map(p => `PARTICIPANT:${p.individualId}`),
  ]);
  // While a delete waits for SRP, nothing else (cn #762 refuses it, BEING_DELETED).
  const deleting = rosters.waiting.some(c => c.kind === 'DELETE' && (c.status === 'PENDING' || c.status === 'SENDING'));
  const allowed = deleting ? { add: false, remove: false, complete: false, suspend: false, correct: false } : allowedActions(rosters.ending);
  const edits = deleting ? NONE : editActions(rosters.ending);
  const ended = rosters.completed;
  const rosterOf = (m: CircleMember) => (m.role === 'tutor' ? shown.tutors : shown.participants);
  // What a "−" asks for: a waiting add still PENDING is taken back (#122; on an ended circle too, #132); anyone else is
  // taken off, by removeFromEndedActivity on an ended circle.
  const removeChange = (m: CircleMember) => {
    const activity = { id: rosters.id, pendingChanges: rosters.waiting };
    return ended ? endedRemoveChange(activity, m.individualId!, roleOf(m)) : rosterRemoveChange(activity, m.individualId!, roleOf(m));
  };
  const person = (m: CircleMember) => (m.individualId === null ? null : rosterOf(m).people.find(p => p.individualId === m.individualId) ?? null);
  const value: Changing = {
    rosters, busy, problem, allowed, edits, asking, person,
    add: role => { setProblem(null); setAdding(role); },
    end: how => { setProblem(null); setEnding(how); },
    // On an ended circle, whoever activity-ui's endedRemovable says (cn: canRemove stays false there).
    canRemove: m => {
      if (ended) return edits.endedRemove && m.individualId !== null && endedRemovable(person(m) ?? { individualId: null });
      return allowed.remove && m.individualId !== null && removable.has(`${roleOf(m)}:${m.individualId}`);
    },
    cancels: m => m.individualId !== null && removeChange(m).action === 'cancel',
    ask: m => { setProblem(null); setAsking(m?.attendeeKey ?? null); },
    markCurrent: (m, current) => edit({ place: placeId, action: 'endedCurrent', activityId: rosters.id, individualId: m.individualId!, role: roleOf(m), current }),
    editDates: () => { setProblem(null); setDating(true); },
    // A waiting add is taken back (cancelActivityChange); anyone else is taken off. Too late to take back, the page is
    // read again, so the add shows as on its way without its "−" (#122).
    remove: m => startTransition(async () => {
      setProblem(null);
      setAsking(null);
      const asked = removeChange(m);
      if (asked.action === 'endedRemove') {
        const refused = await sendChange({ place: placeId, ...asked });
        setProblem(refused);
        if (!refused) router.refresh();
        return;
      }
      if (asked.action === 'remove') {
        setProblem(await change('remove', m.individualId!, roleOf(m)));
        return;
      }
      const refused = await sendChange({ place: placeId, action: 'cancel', changeId: asked.changeId });
      setProblem(refused);
      if (!refused || refused === 'alreadySending') router.refresh();
    }),
  };

  if (dating) {
    return (
      <ActivityUiProvider value={ui}>
        <ActivityDatesFlow owner={owner} send={send} onClose={() => setDating(false)}
          activity={{ id: rosters.id, completed: ended, startDate: rosters.startDate, endDate: rosters.endDate }} />
      </ActivityUiProvider>
    );
  }
  if (ending) {
    const Flow = ending === 'complete' ? CompleteFlow : SuspendFlow;
    return (
      <ActivityUiProvider value={ui}>
        <Flow owner={owner} activity={rosters.ending} send={send} onClose={() => setEnding(null)} />
      </ActivityUiProvider>
    );
  }
  if (adding && ended) {
    // A finished circle (#130): people in SRP only; a participant with the book's Completed mark, a tutor on its book.
    const current = (adding === 'FACILITATOR' ? shown.tutors : shown.participants).people;
    return (
      <ActivityUiProvider value={ui}>
        <EndedAddFlow owner={owner} role={adding} send={send} onClose={() => setAdding(null)}
          activity={{
            id: rosters.id, activityType: 'sc', title: rosters.title, currentIds: current.flatMap(p => (p.individualId ? [p.individualId] : [])),
            completedStudyItems: rosters.ending.completedStudyItems,
          }} />
      </ActivityUiProvider>
    );
  }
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
              {c.keptHere && c.keptHere.length > 0 && (
                <span className="text-[13px] text-[#4a5568]">{t('people.keptHere', { names: c.keptHere.join(', ') })}</span>
              )}
              {c.status !== 'waiting' && <DismissStart id={c.id} describedBy={`change-${c.id}`} />}
            </div>
          ))}
        </Card>
      )}
      {problem && <p role="alert" className="text-sm text-[#9b2c2c]">{t(`problem.${problem}`)}</p>}
    </>
  );
}

/** "+ Add" in a roster card's header (#64): a tutor on the Tutors card, a participant on the Participants card. */
export function AddPerson({ role }: { role: ActivityRole }) {
  const t = useTranslations('starts');
  const changing = useCircleChanging();
  if (!changing) return null;
  const offered = changing.rosters.completed ? changing.edits.endedAdd : changing.rosters.canAdd && changing.allowed.add;
  if (!offered) return null;
  return (
    <button type="button" aria-label={`Add ${(role === 'FACILITATOR' ? TUTORS : PARTICIPANTS).a}`} disabled={changing.busy} onClick={() => changing.add(role)}
      className="flex min-h-11 items-center px-4 text-[13px] font-semibold text-[#2c5282]">
      {t('add')}
    </button>
  );
}

/**
 * The "−" beside a roster row, for whoever cluster-notebook lets the caller take off: one tap, then the page is read
 * again. On an ended circle (#130) it asks first, in the row (RowConfirm), unless it takes back a waiting add (#132).
 */
export function RowRemove({ member }: { member: CircleMember }) {
  const changing = useCircleChanging();
  if (!changing?.canRemove(member)) return null;
  const ended = changing.rosters.completed;
  return (
    <span className="shrink-0 pr-2">
      <RemoveButton label={removeLabel(member.displayName, member.role === 'tutor' ? 'facilitator' : 'participant', 'sc')}
        disabled={changing.busy} onClick={() => (ended && !changing.cancels(member) ? changing.ask(member) : changing.remove(member))} />
    </span>
  );
}

/**
 * A tutor's "Current" tick on an ended circle (#130), where cluster-notebook gives canMarkCurrent: activity-ui's, with its
 * line that SRP no longer credits them for the book once unticked. A waiting mark is drawn ticked as asked.
 */
export function RowCurrent({ member }: { member: CircleMember }) {
  const changing = useCircleChanging();
  const p = changing?.person(member);
  if (!changing?.edits.endedCurrent || !p?.canMarkCurrent) return null;
  return (
    // Narrow, so its no-credit line wraps under the tick and the name keeps its room.
    <span className="max-w-36 shrink-0 pr-2 text-right">
      <CurrentTick name={member.displayName} current={p.current !== false} noCredit={member.role === 'tutor'}
        onChange={current => changing.markCurrent(member, current)} />
    </span>
  );
}

/** Under an ended circle's row once its "−" is tapped (#130): activity-ui's one line, Remove or Cancel. */
export function RowConfirm({ member }: { member: CircleMember }) {
  const changing = useCircleChanging();
  if (!changing || changing.asking !== member.attendeeKey) return null;
  return (
    <div className="basis-full px-4">
      <RemoveConfirm text={ENDED_REMOVE_CONFIRM} onRemove={() => changing.remove(member)} onCancel={() => changing.ask(null)} />
    </div>
  );
}

/** "Change dates" by the circle's facts (#130): its start, and its end once ended, as cluster-notebook offers them. */
export function EditDates() {
  const t = useTranslations('circle');
  const changing = useCircleChanging();
  if (!changing?.edits.dates) return null;
  return (
    <button type="button" disabled={changing.busy} onClick={changing.editDates}
      className="flex min-h-11 items-center self-start text-[14px] font-semibold text-[#2c5282]">
      {t('editDates')}
    </button>
  );
}

/**
 * Under the Participants card (#60): "Complete <book>", and under it Suspend, red and smaller, as nucleus-assistant's activity
 * page. Only what cluster-notebook offers the caller now; nothing while an ending waits for SRP.
 */
export function EndCircle() {
  const t = useTranslations('circle');
  const changing = useCircleChanging();
  if (!changing) return null;
  const { allowed, rosters, busy, end } = changing;
  const book = rosters.ending.currentStudyItem?.name;
  if (!book || (!allowed.complete && !allowed.suspend)) return null;
  return (
    <div className="flex flex-col items-center gap-1">
      {allowed.complete && (
        <button type="button" disabled={busy} onClick={() => end('complete')}
          className="btn-primary flex h-12 w-full items-center justify-center rounded-lg text-base font-semibold">
          {t('complete', { book })}
        </button>
      )}
      {allowed.suspend && (
        <button type="button" disabled={busy} onClick={() => end('suspend')}
          className="flex min-h-11 items-center px-4 text-[14px] font-semibold text-[#c53030]">
          {t('suspend')}
        </button>
      )}
    </div>
  );
}

/** Above "Who completed it": the sections each participant has recorded of this book. Shown, not required. */
function CompletionGuide({ guide }: { guide: CircleGuide }) {
  const t = useTranslations('circle');
  if (guide.total === 0 || guide.people.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 rounded-md bg-[#f7fafc] px-3 py-2 text-[14px] text-[#2d3748]">
      <div className="text-[13px] font-semibold text-[#4a5568]">{t('guideTitle')}</div>
      <ul>
        {guide.people.map(p => (
          <li key={p.key} className="flex justify-between gap-2 py-0.5">
            <span>{p.name}<SrpMarks inSrp={p.inSrp} possibleMatch={p.possibleMatch} /></span>
            <span className="shrink-0 text-[#4a5568]">{p.studied === null ? t('guideNone') : t('guideCount', { studied: p.studied, total: guide.total })}</span>
          </li>
        ))}
      </ul>
      <div className="text-[13px] text-[#4a5568]">{t('guideNote')}</div>
    </div>
  );
}

/**
 * At the bottom of the circle page, for whoever cluster-notebook lets delete it (#124, cn #762, owner's Q32): activity-ui's
 * Danger Zone, in nucleus-assistant's words, with what goes with it, confirmed by typing its name. Deleted at once (SRP
 * didn't have it), the circle has gone: back to My circles. Else it waits for SRP, shown above the rosters as other
 * changes are, and the zone goes.
 */
export function DeleteCircle() {
  const t = useTranslations();
  const router = useRouter();
  const changing = useCircleChanging();
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (!changing?.rosters.canDelete) return null;
  const { rosters } = changing;
  const onDelete = () => startTransition(async () => {
    setError(null);
    const answer = await deleteCircle(rosters.id);
    if (answer.problem) {
      setError(t(`problem.${answer.problem}`));
      return;
    }
    if (answer.done) router.replace('/');
    else router.refresh();
  });
  return (
    <DeleteZone name={rosters.title} notice={activityDeleteNotice('sc')} buttonLabel={activityDeleteLabel('sc')} onDelete={onDelete} busy={busy} error={error}
      count={deleteZoneCount(rosters.deleteImpact)} />
  );
}
