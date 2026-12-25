import { redirect } from 'next/navigation';
import { circleHref } from '@/lib/circleStarts';

/** Was the circle's people page: who is on a circle is changed on the circle page itself now (#59). */
export default async function CirclePeoplePage({ params, searchParams }: PageProps<'/circles/[id]/people'>) {
  const [{ id }, { from }] = await Promise.all([params, searchParams]);
  redirect(circleHref(decodeURIComponent(id), from));
}
