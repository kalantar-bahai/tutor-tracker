import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import CircleList from '@/components/CircleList';
import Page, { Hint } from '@/components/Page';
import ParticipantList from '@/components/ParticipantList';
import ProblemCard from '@/components/ProblemCard';
import { displayName, getMe, getMyCircles, getMyParticipants } from '@/lib/clusterNotebook';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';
import type { CircleSummary, Member } from '@/lib/clusterNotebook/types';

/** Participants of the caller's circles whom cluster-notebook doesn't hold, by name. With no id to tell them apart, a name is listed once. */
function unheld(circles: CircleSummary[]): Member[] {
  const seen = new Map<string, Member>();
  for (const m of circles.flatMap(c => c.unheld)) if (!seen.has(m.displayName)) seen.set(m.displayName, m);
  return [...seen.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
}

export default async function Home({ searchParams }: PageProps<'/'>) {
  await requireSignedIn();
  const t = await getTranslations();
  const [{ saved, deleted }, me, circles, people] = await Promise.all([
    searchParams, load('getMe', getMe), load('getMyCircles', getMyCircles), load('getMyParticipants', getMyParticipants),
  ]);
  const notLinked = me.data === null;
  return (
    <>
      <AppHeader title={t('app.name')} subtitle={me.data ? t('home.signedInAs', { name: displayName(me.data) }) : undefined}>
        <Link href="/signout" className="flex h-11 shrink-0 items-center text-sm">{t('home.signOut')}</Link>
      </AppHeader>
      <Page>
        {(saved || deleted) && (
          <p role="status" className="rounded-lg border border-[#9ae6b4] bg-[#f0fff4] px-4 py-3 text-[15px] text-[#22543d]">{t(saved ? 'home.saved' : 'home.deleted')}</p>
        )}
        {notLinked ? <p>{t('home.notLinked')}</p> : circles.problem || people.problem ? <ProblemCard problem={(circles.problem ?? people.problem)!} /> : (
          <>
            <CircleList circles={circles.data} />
            <ParticipantList people={people.data} unheld={unheld(circles.data)} />
            <Hint>{t('home.fromSrp')}</Hint>
          </>
        )}
      </Page>
    </>
  );
}
