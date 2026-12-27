import { activityDatesText } from '@kalantar-bahai/activity-ui';
import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import { CircleFacts, bookHref } from '@/components/MyStudy';
import { MyCircleGatherings, MyCircleRoster } from '@/components/MyCircle';
import Page from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getMyCircle } from '@/lib/clusterNotebook';
import { circleRecord } from '@/lib/myStudy';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

/** One of the caller's circles, from their side: who is in it and its gatherings. Names only, no notes. */
// Opened from "Circles I tutored before" (#72), it goes back there; else to the book in their study.
export default async function MyCirclePage({ params, searchParams }: PageProps<'/study/circles/[id]'>) {
  await requireSignedIn();
  const id = decodeURIComponent((await params).id);
  const fromCircles = (await searchParams).from === 'circles';
  const { data: circle, problem } = await load('getMyCircle', () => getMyCircle(id));
  if (problem) return <ProblemPage problem={problem} back={fromCircles ? '/' : '/?tab=study'} />;
  const t = await getTranslations();
  const { summary } = circle;
  const covers = !summary.book ? summary.title
    : summary.unitNumber === null ? t('text.bookHeading', { book: summary.book.number, title: summary.book.title })
    : t('text.bookUnit', { book: t('text.book', { book: summary.book.number }), unit: summary.unitNumber });
  // Its dates as their row in My study gives them (#103): their own, "(completed)" by their own mark on its roster.
  const studyItem = summary.book && (summary.unitNumber === null ? t('text.book', { book: summary.book.number })
    : t('text.bookUnit', { book: t('text.book', { book: summary.book.number }), unit: summary.unitNumber }));
  const you = circle.roster.find(p => p.isYou);
  const dates = activityDatesText(circleRecord(summary, undefined, summary.id, studyItem, summary.book?.title ?? null, you?.completed ?? null));
  return (
    <>
      <AppHeader title={covers} subtitle={summary.title} back={fromCircles ? '/' : summary.book ? bookHref(summary.book.key) : '/?tab=study'} />
      <Page>
        <CircleFacts circle={summary} dates={dates} />
        <MyCircleRoster circle={circle} />
        <MyCircleGatherings circle={circle} />
      </Page>
    </>
  );
}
