import { checkMyStudyInSrp, getMySrpCheck } from '@/lib/clusterNotebook';
import { answer, badRequest, crossSite, shortText } from '@/lib/activityRoutes';

/** Person ids are at most this long. */
const MAX_ID = 200;

// The check of the caller's own SRP record (Q35 B), for My study's "Looking for additional records…". POST asks for
// one, which cluster-notebook queues only when none waits or ended in the last day; GET reads where it stands and asks
// for nothing, for polling. What it finds comes with myStudy itself. With a person (#87): theirs, for their page,
// which cluster-notebook allows whoever may read their study record, and asks SRP at most once a day for each person.
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const body = await request.json().catch(() => null) as { person?: unknown } | null;
  if (!body || typeof body !== 'object') return badRequest();
  const person = body.person === undefined ? undefined : shortText(body.person, MAX_ID);
  if (person === null) return badRequest();
  return answer('checkMyStudyInSrp', async () => ({ check: await checkMyStudyInSrp(person) }));
}

export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get('person');
  const person = asked === null ? undefined : shortText(asked, MAX_ID);
  if (person === null) return badRequest();
  return answer('getMySrpCheck', async () => ({ check: await getMySrpCheck(person) }));
}
