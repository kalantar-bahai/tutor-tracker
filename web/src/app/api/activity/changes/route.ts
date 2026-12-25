import { parseActivityChange, type ActivityChangeBody } from '@kalantar-bahai/activity-ui';
import { changeCirclePerson, getCircleStarts, startCircle } from '@/lib/clusterNotebook';
import { answer, badRequest, crossSite } from '@/lib/activityRoutes';

/** The most people one new circle names: well above any real circle, to keep a request small. */
const MAX_PEOPLE = 100;
/** Ids and names are at most this long. */
const MAX_TEXT = 200;

// One change from the activity screens, from a page on a place (by id): a new study circle (#42 step 1), or someone
// added to a circle or taken off it (step 2). cluster-notebook decides whether the caller may.
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const parsed = parseActivityChange(await request.json().catch(() => null));
  if (!parsed.ok || !('place' in parsed.value)) return badRequest();
  const change = parsed.value;
  if (change.action === 'create') return create(change);
  if (change.action === 'add' || change.action === 'remove') {
    if ([change.place, change.activityId, change.individualId].some(v => v.length > MAX_TEXT)) return badRequest();
    const { action, activityId: circleId, individualId, role } = change;
    return answer(action === 'add' ? 'addCirclePerson' : 'removeCirclePerson',
      async () => ({ change: await changeCirclePerson({ action, circleId, individualId, role }) }),
      { ALREADY_ON_ITEM: 'alreadyOn', NOT_ON_ITEM: 'notOn', ACTIVITY_COMPLETED: 'circleCompleted', CHANGE_PENDING: 'changePending' });
  }
  return badRequest();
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
