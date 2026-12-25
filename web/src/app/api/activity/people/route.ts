import { createPerson, searchPeople } from '@/lib/clusterNotebook';
import { answer, answerSave, badRequest, crossSite, shortText } from '@/lib/activityRoutes';

/** At most this many people per search; the picker asks for one more to know there are others. */
export const MAX_PEOPLE = 21;
/** The person form's fields, the only ones a patch may hold (cluster-notebook's PersonDetailsPatch). */
const PATCH_FIELDS = new Set(['firstName', 'familyName', 'sex', 'birthdate', 'estimatedBirthYear', 'address', 'phones', 'emails', 'devotionalHost', 'items', 'contacts']);
/** Well above any real form, to keep a request small. */
const MAX_PATCH = 20_000;

// People to put on a circle: cluster-notebook's search of the place's cluster, for whoever it lets see them.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const place = shortText(params.get('place'), 200);
  const search = shortText(params.get('q'), 100);
  const limit = Number(params.get('limit') ?? MAX_PEOPLE);
  if (!place || !search || !Number.isInteger(limit) || limit < 1 || limit > MAX_PEOPLE) return badRequest();
  return answer('searchPeople', async () => ({ people: await searchPeople(place, search, limit) }));
}

// Add person (#42 step 3): someone the cluster has no record of, made with the person form, kept here only. A tutor
// gives one of their places (moveTo) and no note; cluster-notebook decides, and checks every field.
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const text = await request.text();
  if (text.length > MAX_PATCH) return badRequest();
  let body: { cluster?: unknown; patch?: unknown; place?: unknown };
  try {
    body = JSON.parse(text);
  } catch {
    return badRequest();
  }
  const cluster = shortText(body?.cluster, 200);
  const place = body?.place === null ? null : shortText(body?.place, 200);
  const patch = body?.patch;
  if (!cluster || place === undefined || (body.place !== null && !place)) return badRequest();
  if (typeof patch !== 'object' || patch === null || Array.isArray(patch) || Object.keys(patch).some(k => !PATCH_FIELDS.has(k))) return badRequest();
  return answerSave('createPerson', () => createPerson({ cluster, patch, moveTo: place }));
}
