import { checkMyStudyInSrp, getMySrpCheck } from '@/lib/clusterNotebook';
import { answer, crossSite } from '@/lib/activityRoutes';

// The check of the caller's own SRP record (Q35 B), for My study's "Looking for additional records…". POST asks for
// one, which cluster-notebook queues only when none waits or ended in the last day; GET reads where it stands and asks
// for nothing, for polling. What it finds comes with myStudy itself.
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  return answer('checkMyStudyInSrp', async () => ({ check: await checkMyStudyInSrp() }));
}

export async function GET() {
  return answer('getMySrpCheck', async () => ({ check: await getMySrpCheck() }));
}
