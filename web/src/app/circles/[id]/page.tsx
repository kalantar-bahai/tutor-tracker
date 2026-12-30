import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import Card from '@/components/Card';
import { facilitatorWords, participantWords } from '@kalantar-bahai/activity-ui';
import { AddPerson, CircleChangeRows, CircleChanging, CircleRosterRows, DeleteCircle, EditDates, EndCircle } from '@/components/CircleChanges';
import { CircleCovers, CircleGatherings, CircleRoster, CircleSections, GatheringNotes, recordHref } from '@/components/CircleView';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getCircle, getCircleRosters } from '@/lib/clusterNotebook';
import { shownRosters, withWaiting } from '@/lib/waitingRoster';
import { load } from '@/lib/problem';
import { bookHref } from '@/components/MyStudy';
import { requireSignedIn } from '@/lib/session';

/**
 * A circle: what it has done, who is in it now, then the notes on its gatherings. An ended one (#101) opens here too,
 * each part as cluster-notebook allows the caller (#701): never Complete or Suspend.
 */
export default async function CirclePage({ params, searchParams }: PageProps<'/circles/[id]'>) {
  await requireSignedIn();
  const [{ id }, { saved, deleted, from, book }] = await Promise.all([params, searchParams]);
  const { data: circle, problem } = await load('getCircle', () => getCircle(decodeURIComponent(id)));
  if (problem) return <ProblemPage problem={problem} />;
  const t = await getTranslations();
  // Who may be taken off, and the changes waiting for SRP (#59): only for whoever may change who is on it, delete it or
  // edit it (#130). If they can't be read, the page still shows, without changing anyone.
  const reads = circle.canChangePeople || circle.deleteOffered || circle.editOffered;
  const rosters = reads ? (await load('getCircleRosters', () => getCircleRosters(circle.id))).data : undefined;
  // Its roster and dates as shown: each change still waiting for SRP drawn on them (#122, #130), as nucleus-assistant
  // draws them. Where the activity is read, its own dates, as precise as SRP holds them (cn #785); a waiting one is a
  // whole day.
  const dated = rosters ? shownRosters(rosters) : null;
  const summary = rosters && dated
    ? {
      ...circle.summary, startedOn: dated.startDate, completedOn: dated.endDate,
      startedOnPrecision: dated.startDate === rosters.startDate ? rosters.startDatePrecision : null,
      completedOnPrecision: dated.endDate === rosters.endDate ? rosters.endDatePrecision : null,
    }
    : circle.summary;
  const shown = { ...circle, summary, roster: withWaiting(circle.roster, rosters) };
  // The book's sections each person's count is of.
  const total = circle.sections.filter(s => !s.retired).length;
  const page = (
    <>
      {/* Back to where it was opened: the Accompanying lists, a book of My study (#101), else My circles. */}
      <AppHeader title={circle.title} back={from === 'accompanying' ? '/?tab=accompanying' : from === 'study' && typeof book === 'string' ? bookHref(book) : '/'} />
      <Page>
        {(saved || deleted) && (
          <p role="status" className="rounded-lg border border-[#9ae6b4] bg-[#f0fff4] px-4 py-3 text-[15px] text-[#22543d]">
            {t(saved ? 'circle.saved' : 'circle.deleted')}
          </p>
        )}
        <div className="flex flex-col gap-3">
          <CircleCovers circle={shown} />
          <EditDates />
          {circle.canRecord ? (
            <Link href={recordHref(circle.id)}
              className="btn-primary flex h-12 items-center justify-center rounded-lg text-base font-semibold">
              {t('circle.record')}
            </Link>
          ) : <Hint>{circle.suspended ? t('problem.circleSuspended') : circle.completed ? t('problem.circleCompleted') : t('record.cannotRecord')}</Hint>}
        </div>
        <CircleSections circle={circle} />
        <CircleGatherings circle={circle} />
        <CircleChangeRows />
        {/* Two cards, as nucleus-assistant's activity page (#64), in the activity screens' words. */}
        <Card title={facilitatorWords('sc').Many} action={<AddPerson role="FACILITATOR" />}>
          <CircleRosterRows role="FACILITATOR" members={shown.roster} total={total}><CircleRoster circle={shown} role="tutor" /></CircleRosterRows>
        </Card>
        <Card title={participantWords('sc').Many} action={<AddPerson role="PARTICIPANT" />}>
          <CircleRosterRows role="PARTICIPANT" members={shown.roster} total={total}><CircleRoster circle={shown} role="participant" /></CircleRosterRows>
        </Card>
        {/* Never Complete or Suspend on a circle that has ended (#101), whatever it is offered. */}
        {!circle.completed && <EndCircle />}
        <Card title={t('circle.notes')}>
          <GatheringNotes circle={circle} />
        </Card>
        <Hint>{t('circle.notesWhoSees')}</Hint>
        {/* Last on the page (#124): only a duplicate or one created in error. */}
        <DeleteCircle />
      </Page>
    </>
  );
  if (!rosters) return page;
  // The completion guide: each participant's sections of this book, as the roster card counts them.
  const guide = {
    total,
    people: circle.roster.filter(m => m.role === 'participant').map(m => ({ key: m.attendeeKey, name: m.displayName, inSrp: m.inSrp, possibleMatch: m.possibleMatch, studied: m.studiedCount })),
  };
  return <CircleChanging rosters={rosters} placeId={circle.place.id} clusterName={circle.place.clusterName} guide={guide}>{page}</CircleChanging>;
}
