import { getStudyItems } from '@/lib/clusterNotebook';
import { answer, badRequest } from '@/lib/activityRoutes';

// The books a new study circle can study (ActivityClient.studyItems). Only study circles start here.
export async function GET(request: Request) {
  const type = new URL(request.url).searchParams.get('type');
  if (type !== 'sc') return badRequest();
  return answer('studyItems', async () => ({ items: await getStudyItems() }));
}
