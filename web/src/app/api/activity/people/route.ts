import { searchPeople } from '@/lib/clusterNotebook';
import { answer, badRequest, shortText } from '@/lib/activityRoutes';

/** At most this many people per search; the picker asks for one more to know there are others. */
export const MAX_PEOPLE = 21;

// People to put on a new study circle: cluster-notebook's search of the place's cluster, for whoever it lets see them.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const place = shortText(params.get('place'), 200);
  const search = shortText(params.get('q'), 100);
  const limit = Number(params.get('limit') ?? MAX_PEOPLE);
  if (!place || !search || !Number.isInteger(limit) || limit < 1 || limit > MAX_PEOPLE) return badRequest();
  return answer('searchPeople', async () => ({ people: await searchPeople(place, search, limit) }));
}
