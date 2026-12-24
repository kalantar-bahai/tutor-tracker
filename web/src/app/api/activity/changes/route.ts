import { parseActivityChange } from '@kalantar-bahai/activity-ui';
import { getCircleStarts, startCircle } from '@/lib/clusterNotebook';
import { answer, badRequest, crossSite } from '@/lib/activityRoutes';

/** The most people one new circle names: well above any real circle, to keep a request small. */
const MAX_PEOPLE = 100;

// One change from the activity screens. For now only a new study circle (#42 step 1); adding and removing people come
// with the roster. Where it goes is one of the caller's create places, by id: its kind says how cluster-notebook takes it.
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const body = await request.json().catch(() => null);
  const parsed = parseActivityChange(body);
  if (!parsed.ok) return badRequest();
  const change = parsed.value;
  if (change.action !== 'create' || change.activityType !== 'sc' || !('place' in change)) return badRequest();
  const people = [...change.facilitators, ...change.participants];
  if (people.length > MAX_PEOPLE || [change.place, change.studyItem, ...people].some(v => v.length > 200)) return badRequest();
  return answer('startCircle', async () => {
    const { places } = await getCircleStarts();
    // A place not among them goes as a place id, for cluster-notebook to refuse or not.
    const place = places.find(p => p.id === change.place) ?? { id: change.place, kind: 'other' as const };
    const { id } = await startCircle({
      place, startDate: change.startDate, studyItem: change.studyItem, facilitators: change.facilitators, participants: change.participants,
    });
    return { change: { id } };
  }, { BAD_DATE: 'badStartDate', UNKNOWN_STUDY_ITEM: 'unknownBook', PERSON_DETAILS_MISSING: 'personDetailsMissing' });
}
