import { getCircleStarts } from '@/lib/clusterNotebook';
import { answer } from '@/lib/activityRoutes';

const KIND = { nucleus: 'NUCLEUS', locality: 'LOCALITY', other: 'OTHER' } as const;

// Where the caller may start a study circle, and so add someone (cluster-notebook's circleCreatePlaces), in
// activity-ui's StudyPlace shape.
export async function GET() {
  return answer('circleCreatePlaces', async () => ({
    places: (await getCircleStarts()).places.map(p => ({ id: p.id, name: p.name, kind: KIND[p.kind], locationId: p.locationId, clusterName: p.clusterName })),
  }));
}
