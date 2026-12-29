import { shownActivity, type ActivityRole, type DrawnActivity, type Roster } from '@kalantar-bahai/activity-ui';
import type { CircleMember, CircleRosters } from './clusterNotebook/types';

// A circle's waiting adds and removals drawn on its roster (#122), by activity-ui's drawing (#58), as nucleus-assistant
// draws them: someone added shows at once, someone taken off goes at once, with no mark. Endings aren't drawn here: the
// circle page lists one still waiting.

const ROLE: Record<CircleMember['role'], ActivityRole> = { tutor: 'FACILITATOR', participant: 'PARTICIPANT' };

/** The rosters as shown: cluster-notebook's, with each waiting add and removal drawn on them. */
export function shownRosters(r: Pick<CircleRosters, 'tutors' | 'participants' | 'waiting'>): { tutors: Roster; participants: Roster } {
  const drawn: DrawnActivity = {
    completed: false, endDate: null, facilitators: r.tutors, participants: r.participants, currentStudyItem: null, completedStudyItems: [],
    pendingChanges: r.waiting.filter(c => c.kind === 'ADD_PERSON' || c.kind === 'REMOVE_PERSON'),
  };
  const shown = shownActivity(drawn);
  return { tutors: shown.facilitators, participants: shown.participants };
}

const ids = (r: Roster) => new Set(r.people.flatMap(p => (p.individualId ? [p.individualId] : [])));

/**
 * The circle page's roster with the waiting changes drawn on it: those a waiting removal takes off are left out, and
 * those a waiting add brings come last in their role, with no progress (none is read for them yet).
 */
export function withWaiting(members: CircleMember[], r: Pick<CircleRosters, 'tutors' | 'participants' | 'waiting'> | undefined): CircleMember[] {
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
      inSrp: true, possibleMatch: false, studiedCount: null, completed: null,
    })));
  return [...kept, ...added];
}
