import NewCircle from '@/components/NewCircle';
import ProblemPage from '@/components/ProblemPage';
import { getCircleStarts } from '@/lib/clusterNotebook';
import { newCircleBack } from '@/lib/circleStarts';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

/** A new study circle, from "+ Add" on a card of circles: where cluster-notebook lets the caller start one. */
export default async function NewCirclePage({ searchParams }: PageProps<'/circles/new'>) {
  await requireSignedIn();
  const back = newCircleBack((await searchParams).tab);
  const starts = await load('getCircleStarts', getCircleStarts);
  if (starts.problem) return <ProblemPage problem={starts.problem} back={back} />;
  return <NewCircle places={starts.data.places} areas={starts.data.areas} back={back} />;
}
