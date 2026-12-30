import { shownActivity, type ActivityRole, type DrawnActivity, type Roster, type RowsActivity } from '@kalantar-bahai/activity-ui';
import type { CircleMember, CircleRosters } from './clusterNotebook/types';

// A circle's waiting adds and removals drawn on its roster (#122), by activity-ui's drawing (#58), as nucleus-assistant
// draws them: someone added shows at once, someone taken off goes at once, with no mark. So are an ended circle's edits
// (#130): someone added or taken off, a tutor's Current mark, and its dates. Endings aren't drawn here: the circle page
// lists one still waiting.

/** The waiting kinds drawn on the circle page rather than listed (#122, #130). */
export const DRAWN_KINDS = ['ADD_PERSON', 'REMOVE_PERSON', 'DELETE_PERSON', 'ENDED_ADD', 'ENDED_REMOVE', 'ENDED_CURRENT', 'ACTIVITY_DATES', 'CORRECT'];

type Drawable = Pick<CircleRosters, 'tutors' | 'participants' | 'waiting' | 'completed' | 'startDate' | 'endDate'>;

const ROLE: Record<CircleMember['role'], ActivityRole> = { tutor: 'FACILITATOR', participant: 'PARTICIPANT' };

/** The rosters and dates as shown: cluster-notebook's, with each waiting change of DRAWN_KINDS drawn on them. */
export function shownRosters(r: Drawable): { tutors: Roster; participants: Roster; startDate: string | null; endDate: string | null } {
  const drawn: DrawnActivity = {
    completed: r.completed, startDate: r.startDate, endDate: r.endDate, facilitators: r.tutors, participants: r.participants,
    currentStudyItem: null, completedStudyItems: [], pendingChanges: r.waiting.filter(c => DRAWN_KINDS.includes(c.kind)),
  };
  const shown = shownActivity(drawn);
  return { tutors: shown.facilitators, participants: shown.participants, startDate: shown.startDate ?? null, endDate: shown.endDate };
}

/**
 * The circle as its roster rows read it (#135, activity-ui's rosterRows): its lists and books with each waiting change of
 * DRAWN_KINDS drawn on them, and all its waiting changes, for what may still be taken back or is ending it. While a
 * delete waits for SRP, nothing is offered (cn #762 refuses it, BEING_DELETED).
 */
export function rowsActivity(r: CircleRosters): RowsActivity {
  const waiting = r.waiting.filter(c => c.status === 'PENDING' || c.status === 'SENDING');
  const deleting = waiting.some(c => c.kind === 'DELETE');
  const shown = shownActivity<RowsActivity>({
    id: r.id, activityType: 'sc', changeKinds: deleting ? [] : r.changeKinds,
    completed: r.completed, startDate: r.startDate, endDate: r.endDate, facilitators: r.tutors, participants: r.participants,
    currentStudyItem: r.currentStudyItem, completedStudyItems: r.completedStudyItems, pendingChanges: r.waiting.filter(c => DRAWN_KINDS.includes(c.kind)),
  });
  return { ...shown, pendingChanges: r.waiting };
}

const ids = (r: Roster) => new Set(r.people.flatMap(p => (p.individualId ? [p.individualId] : [])));

/**
 * The circle page's roster with the waiting changes drawn on it: those a waiting removal takes off are left out, and
 * those a waiting add brings come last in their role, with no progress (none is read for them yet).
 */
export function withWaiting(members: CircleMember[], r: Drawable | undefined): CircleMember[] {
  if (!r || r.waiting.length === 0) return members;
  const shown = shownRosters(r);
  const before = { tutor: ids(r.tutors), participant: ids(r.participants) };
  const after = { tutor: shown.tutors, participant: shown.participants };
  const kept = members.filter(m => m.individualId === null || !before[m.role].has(m.individualId) || ids(after[m.role]).has(m.individualId));
  const added = (['tutor', 'participant'] as const).flatMap(role => after[role].people
    .filter(p => p.individualId && !before[role].has(p.individualId) && !kept.some(m => m.role === role && m.individualId === p.individualId))
    .map((p): CircleMember => ({
      attendeeKey: `waiting-${ROLE[role]}-${p.individualId}`, individualId: p.individualId, role,
      displayName: [p.firstName, p.familyName].filter(Boolean).join(' ') || '—',
      inSrp: true, possibleMatch: false, studiedCount: null,
      // Added to an ended circle with the book's Completed mark, or not (#130).
      completed: r.completed && role === 'participant' ? p.completed ?? null : null,
    })));
  return [...kept, ...added];
}
