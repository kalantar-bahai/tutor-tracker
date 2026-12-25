import { newPersonTemplate } from '@/lib/clusterNotebook';
import { answer, badRequest, shortText } from '@/lib/activityRoutes';

// The person form for someone not made yet in a cluster (by name), as cluster-notebook answers the caller: for a
// tutor, with addsAsTutor (cluster-notebook #628).
export async function GET(request: Request) {
  const cluster = shortText(new URL(request.url).searchParams.get('cluster'), 200);
  if (!cluster) return badRequest();
  return answer('newPersonTemplate', async () => ({ details: await newPersonTemplate(cluster) }));
}
