import Link from 'next/link';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import AreaCircles from '@/components/AreaCircles';
import CircleList from '@/components/CircleList';
import HomeTabs from '@/components/HomeTabs';
import { AllBooks, YourBooks } from '@/components/MyStudy';
import Page, { Hint } from '@/components/Page';
import ParticipantList from '@/components/ParticipantList';
import ProblemCard from '@/components/ProblemCard';
import TutorList from '@/components/TutorList';
import { homeTabs, tabOf, todayOf } from '@/lib/accompanying';
import {
  canAccompany, displayName, getAreaCircles, getCircleStarts, getMe, getMyCircles, getMyParticipants, getMyStudy, getStudyTutors,
} from '@/lib/clusterNotebook';
import { cameBackWith, createLink, shownCreates, type ShownCreate } from '@/lib/nucleusAssistant';
import { nucleusAssistantFor } from '@/lib/nucleusAssistantLinks';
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

/**
 * "+ Add" for a new study circle on a card of `cardPlaceIds`, coming back to `/` with `tab`, and the starts to show.
 * When the starts can't be read, the card is shown without either: it still works.
 */
async function circleStarts(cardPlaceIds: string[], tab: string | undefined): Promise<{ addHref: string | null; creates: ShownCreate[] }> {
  const [starts, links] = await Promise.all([load('getCircleStarts', getCircleStarts), nucleusAssistantFor('/', { tab })]);
  if (!starts.data) return { addHref: null, creates: [] };
  return {
    addHref: links && createLink(links.na, starts.data.places, cardPlaceIds, links.back),
    creates: shownCreates(starts.data.creates, links),
  };
}

async function MyCircles({ circles, tab }: { circles: CircleSummary[]; tab: string | undefined }) {
  const t = await getTranslations('home');
  const [people, starts] = await Promise.all([load('getMyParticipants', getMyParticipants), circleStarts(circles.map(c => c.placeId), tab)]);
  if (people.problem) return <ProblemCard problem={people.problem} />;
  return (
    <>
      <CircleList circles={circles} {...starts} />
      <ParticipantList people={people.data} unheld={unheld(circles)} />
      <Hint>{t('fromSrp')}</Hint>
    </>
  );
}

async function Accompanying({ tab }: { tab: string | undefined }) {
  const t = await getTranslations('accompanying');
  const [circles, tutors] = await Promise.all([
    load('getAreaCircles', () => getAreaCircles(true)), load('getStudyTutors', getStudyTutors),
  ]);
  if (circles.problem || tutors.problem) return <ProblemCard problem={(circles.problem ?? tutors.problem)!} />;
  const starts = await circleStarts(circles.data.map(c => c.placeId), tab);
  await connection();
  return (
    <>
      <AreaCircles circles={circles.data} today={todayOf(new Date())} {...starts} />
      <TutorList tutors={tutors.data} />
      <Hint>{t('fromSrp')}</Hint>
    </>
  );
}

async function MyStudyTab() {
  const t = await getTranslations('study');
  const study = await load('getMyStudy', getMyStudy);
  if (study.problem) return <ProblemCard problem={study.problem} />;
  return (
    <>
      <AllBooks books={study.data.books} />
      <YourBooks study={study.data} />
      <Hint>{t('fromCircles')}</Hint>
    </>
  );
}

export default async function Home({ searchParams }: PageProps<'/'>) {
  await requireSignedIn();
  const query = await searchParams;
  const asked = typeof query.tab === 'string' ? query.tab : undefined;
  // Back from nucleus-assistant with a circle it made: open it (with or without, the page shows as it was).
  const made = cameBackWith(query);
  if (made) redirect(`/circles/${encodeURIComponent(made)}${asked === 'accompanying' ? '?from=accompanying' : ''}`);
  const t = await getTranslations();
  const [me, circles, accompany] = await Promise.all([
    load('getMe', getMe), load('getMyCircles', getMyCircles), load('canAccompany', canAccompany),
  ]);
  // A failed check hides the tab; My circles still works.
  const accompanies = accompany.data === true;
  const notLinked = me.data === null;
  // A failed load of the circles still offers My circles, to say so there.
  const tabs = homeTabs({ tutors: !notLinked && circles.data?.length !== 0, accompanies });
  const tab = tabOf(asked, tabs);
  return (
    <>
      <AppHeader title={t('app.name')} subtitle={me.data ? t('home.signedInAs', { name: displayName(me.data) }) : undefined}>
        <Link href="/signout" className="flex h-11 shrink-0 items-center text-sm">{t('home.signOut')}</Link>
      </AppHeader>
      <Page>
        <KeepScrollPosition key={tab} />
        {tabs.length > 1 && <HomeTabs tabs={tabs} current={tab} />}
        {tab === 'accompanying' ? <Accompanying tab={asked} />
          : tab === 'study' ? (notLinked ? <p>{t('study.notLinked')}</p> : <MyStudyTab />)
          : notLinked ? <p>{t('home.notLinked')}</p>
          : circles.problem ? <ProblemCard problem={circles.problem} />
          : <MyCircles circles={circles.data} tab={asked} />}
      </Page>
    </>
  );
}
