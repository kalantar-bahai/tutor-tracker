import CirclePeople from '@/components/CirclePeople';
import ProblemPage from '@/components/ProblemPage';
import { getCircle, getCircleRosters } from '@/lib/clusterNotebook';
import { circleBack, circlePeopleBack } from '@/lib/circleStarts';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

/** Who is on a circle, for its tutor to add and take off: from "+ Add" on "Who is participating now". */
export default async function CirclePeoplePage({ params, searchParams }: PageProps<'/circles/[id]/people'>) {
  await requireSignedIn();
  const [{ id: raw }, { from }] = await Promise.all([params, searchParams]);
  const id = decodeURIComponent(raw);
  const back = circlePeopleBack(id, from);
  const [circle, rosters] = await Promise.all([load('getCircle', () => getCircle(id)), load('getCircleRosters', () => getCircleRosters(id))]);
  if (circle.problem || rosters.problem) return <ProblemPage problem={(circle.problem ?? rosters.problem)!} back={circleBack(from)} />;
  return <CirclePeople circle={rosters.data} placeId={circle.data.place.id} clusterName={circle.data.place.clusterName} back={back} />;
}
