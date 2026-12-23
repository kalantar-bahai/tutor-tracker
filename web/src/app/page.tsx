import Link from 'next/link';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import AreaCircles from '@/components/AreaCircles';
import CircleList from '@/components/CircleList';
import HomeTabs from '@/components/HomeTabs';
import Page, { Hint } from '@/components/Page';
import ParticipantList from '@/components/ParticipantList';
import ProblemCard from '@/components/ProblemCard';
import TutorList from '@/components/TutorList';
import { tabOf, todayOf } from '@/lib/accompanying';
import {
  canAccompany, displayName, getAreaCircles, getMe, getMyCircles, getMyParticipants, getStudyTutors,
} from '@/lib/clusterNotebook';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';
import { KeepScrollPosition } from '@/lib/viewState';
import type { CircleSummary, Member } from '@/lib/clusterNotebook/types';

/** Participants of the caller's circles whom cluster-notebook doesn't hold, by name. With no id to tell them apart, a name is listed once. */
function unheld(circles: CircleSummary[]): Member[] {
  const seen = new Map<string, Member>();
  for (const m of circles.flatMap(c => c.unheld)) if (!seen.has(m.displayName)) seen.set(m.displayName, m);
  return [...seen.values()].sort((a, b) => a.displayName.localeCompare(b.displayName));
}

async function MyCircles({ circles }: { circles: CircleSummary[] }) {
  const t = await getTranslations('home');
  const people = await load('getMyParticipants', getMyParticipants);
  if (people.problem) return <ProblemCard problem={people.problem} />;
  return (
    <>
      <CircleList circles={circles} />
      <ParticipantList people={people.data} unheld={unheld(circles)} />
      <Hint>{t('fromSrp')}</Hint>
    </>
  );
}

async function Accompanying({ showCompleted }: { showCompleted: boolean }) {
  const t = await getTranslations('accompanying');
  const [circles, tutors] = await Promise.all([
    load('getAreaCircles', () => getAreaCircles(showCompleted)), load('getStudyTutors', getStudyTutors),
  ]);
  if (circles.problem || tutors.problem) return <ProblemCard problem={(circles.problem ?? tutors.problem)!} />;
  await connection();
  return (
    <>
      <AreaCircles circles={circles.data} today={todayOf(new Date())} showCompleted={showCompleted} />
      <TutorList tutors={tutors.data} />
      <Hint>{t('fromSrp')}</Hint>
    </>
  );
}

export default async function Home({ searchParams }: PageProps<'/'>) {
  await requireSignedIn();
  const t = await getTranslations();
  const [{ tab: asked, completed }, me, circles, accompany] = await Promise.all([
    searchParams, load('getMe', getMe), load('getMyCircles', getMyCircles), load('canAccompany', canAccompany),
  ]);
  // A failed check hides the tab; My circles still works.
  const accompanies = accompany.data === true;
  const notLinked = me.data === null;
  const tab = tabOf(asked, accompanies, notLinked || circles.data?.length === 0);
  return (
    <>
      <AppHeader title={t('app.name')} subtitle={me.data ? t('home.signedInAs', { name: displayName(me.data) }) : undefined}>
        <Link href="/signout" className="flex h-11 shrink-0 items-center text-sm">{t('home.signOut')}</Link>
      </AppHeader>
      <Page>
        <KeepScrollPosition key={`${tab}:${completed}`} />
        {accompanies && <HomeTabs current={tab} />}
        {tab === 'accompanying' ? <Accompanying showCompleted={completed === '1'} />
          : notLinked ? <p>{t('home.notLinked')}</p>
          : circles.problem ? <ProblemCard problem={circles.problem} />
          : <MyCircles circles={circles.data} />}
      </Page>
    </>
  );
}
