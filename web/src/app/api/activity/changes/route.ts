import { parseActivityChange, type ActivityChangeBody } from '@kalantar-bahai/activity-ui';
import { cancelCircleChange, changeCirclePerson, editCircle, endCircle, getCircleStarts, startCircle, type CircleEdit } from '@/lib/clusterNotebook';
import { answer, badRequest, crossSite } from '@/lib/activityRoutes';
import { EDIT_REFUSALS, type Problem } from '@/lib/problem';

/** The most people one new circle names: well above any real circle, to keep a request small. */
const MAX_PEOPLE = 100;
/** Ids and names are at most this long. */
const MAX_TEXT = 200;

// One change from the activity screens, from a page on a place (by id): a new study circle (#42 step 1), or someone
// added to a circle or taken off it (step 2), or deleted from an open one, added by mistake (#140), a waiting add taken back (#122), a circle completed or suspended (#60), or
// a circle edited (#130): an ended one's people, a tutor's Current mark and a participant's Completed mark (#135), and its
// dates. cluster-notebook decides
// whether the caller may.
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const parsed = parseActivityChange(await request.json().catch(() => null));
  if (!parsed.ok || !('place' in parsed.value)) return badRequest();
  const change = parsed.value;
  if (change.action === 'create') return create(change);
  if (change.action === 'add' || change.action === 'remove' || change.action === 'deletePerson') {
    if ([change.place, change.activityId, change.individualId].some(v => v.length > MAX_TEXT)) return badRequest();
    const { action, activityId: circleId, individualId, role } = change;
    return answer(action === 'add' ? 'addCirclePerson' : action === 'remove' ? 'removeCirclePerson' : 'deleteCirclePerson',
      async () => ({ change: await changeCirclePerson({ action, circleId, individualId, role }) }),
      { ALREADY_ON_ITEM: 'alreadyOn', NOT_ON_ITEM: 'notOn', NOT_ON_ACTIVITY: 'notOn', ACTIVITY_COMPLETED: 'circleCompleted', NO_CURRENT_ITEM: 'circleCompleted',
        CHANGE_PENDING: 'changePending', BEING_DELETED: 'beingDeleted', NOT_YET_AVAILABLE: 'notYetAvailable', ACTIVITY_NOT_IN_SRP: 'notInSrpYet',
        ALREADY_ASKED: 'alreadyAsked', ALREADY_SENDING: 'alreadySending' });
  }
  if (change.action === 'complete' || change.action === 'suspend') return end(change);
  if (change.action === 'endedAdd' || change.action === 'endedRemove' || change.action === 'endedCurrent' || change.action === 'dates'
    || change.action === 'correct') return edit(change);
  // A waiting add's "−" (#122): taken back before it is sent; once sending, cluster-notebook refuses it.
  if (change.action === 'cancel') {
    if (change.changeId.length > MAX_TEXT) return badRequest();
    return answer('cancelCircleChange', async () => {
      await cancelCircleChange(change.changeId);
      return { change: { id: change.changeId } };
    }, { ALREADY_SENDING: 'alreadySending', NOT_FOUND: 'notOn' });
  }
  return badRequest();
}

// An ending's refusals (cluster-notebook's completeStudyItem and suspendActivity).
const ENDING_CODES = {
  ACTIVITY_COMPLETED: 'circleEnded', NO_CURRENT_ITEM: 'circleEnded', CHANGE_PENDING: 'changePending', BEING_DELETED: 'beingDeleted', BAD_DATE: 'badEndDate',
  NOT_YET_AVAILABLE: 'notYetAvailable', ACTIVITY_NOT_IN_SRP: 'notInSrpYet', PERSON_NOT_IN_SRP: 'personNotInSrp', NOT_ON_ITEM: 'notOn',
} as const;

/** Completing a circle's book, with who completed it (the tutor's call, Q31), or suspending it (#60). */
function end(change: Extract<ActivityChangeBody, { action: 'complete' | 'suspend' }> & { place: string }) {
  if ([change.place, change.activityId].some(v => v.length > MAX_TEXT)) return badRequest();
  if (change.action === 'suspend') {
    return answer('suspendCircle', async () => ({ change: await endCircle({ action: 'suspend', circleId: change.activityId, endDate: change.endDate }) }), ENDING_CODES);
  }
  // A study circle ends with its book: nothing comes next.
  if (change.next) return badRequest();
  const people = [...change.marks.map(m => m.individualId), ...change.addedBefore.map(a => a.individualId)];
  if (people.length > MAX_PEOPLE || people.some(v => v.length > MAX_TEXT)) return badRequest();
  return answer('completeCircle', async () => ({
    change: await endCircle({ action: 'complete', circleId: change.activityId, endDate: change.endDate, marks: change.marks, addedBefore: change.addedBefore }),
  }), ENDING_CODES);
}

// An edit's refusals (#130, cn #764): each in activity-ui's words; the rest as the circle's other changes say them.
const EDIT_CODES: Record<string, Problem> = {
  ...Object.fromEntries(EDIT_REFUSALS.map(code => [code, `edit.${code}` as const])),
  BEING_DELETED: 'beingDeleted', ACTIVITY_NOT_IN_SRP: 'notInSrpYet',
};

type Edit = Extract<ActivityChangeBody, { action: 'endedAdd' | 'endedRemove' | 'endedCurrent' | 'dates' | 'correct' }> & { place: string };

/** An edit of a circle, as activity-ui's screens send it; a study circle's tutor is never Co-, and it has one book. */
function edit(change: Edit) {
  if ([change.place, change.activityId].some(v => v.length > MAX_TEXT)) return badRequest();
  const circleId = change.activityId;
  let asked: CircleEdit;
  if (change.action === 'dates') {
    asked = { action: 'dates', circleId, startDate: change.startDate, endDate: change.endDate };
  } else if (change.action === 'correct') {
    // A participant's Completed checkbox on an ended circle (#135, cn's CORRECT): its one book, by name and start.
    const { studyItem, itemStartDate, individualId, completed } = change;
    if ([studyItem, individualId].some(v => v.length > MAX_TEXT)) return badRequest();
    asked = { action: 'correct', circleId, studyItem, itemStartDate, individualId, completed };
  } else {
    if (change.individualId.length > MAX_TEXT) return badRequest();
    const { individualId, role } = change;
    if (change.action === 'endedAdd') {
      if (change.coFacilitator || change.items !== null) return badRequest();
      asked = { action: 'endedAdd', circleId, individualId, role, completed: change.completed };
    } else if (change.action === 'endedRemove') {
      asked = { action: 'endedRemove', circleId, individualId, role };
    } else {
      asked = { action: 'endedCurrent', circleId, individualId, role, current: change.current };
    }
  }
  return answer('editCircle', async () => ({ change: await editCircle(asked) }), EDIT_CODES);
}

/** A new study circle at one of the caller's create places, by id: its kind says how cluster-notebook takes it. */
function create(change: Extract<ActivityChangeBody, { action: 'create' }> & { place: string }) {
  if (change.activityType !== 'sc') return badRequest();
  const people = [...change.facilitators, ...change.participants];
  if (people.length > MAX_PEOPLE || [change.place, change.studyItem, ...people].some(v => v.length > MAX_TEXT)) return badRequest();
  return answer('startCircle', async () => {
    const { places } = await getCircleStarts();
    // A place not among them goes as a place id, for cluster-notebook to refuse or not.
    const place = places.find(p => p.id === change.place) ?? { id: change.place, kind: 'other' as const, clusterName: null };
    const { id } = await startCircle({
      place, startDate: change.startDate, studyItem: change.studyItem, facilitators: change.facilitators, participants: change.participants,
    });
    return { change: { id } };
  }, { BAD_DATE: 'badStartDate', UNKNOWN_STUDY_ITEM: 'unknownBook', PERSON_DETAILS_MISSING: 'personDetailsMissing' });
}
