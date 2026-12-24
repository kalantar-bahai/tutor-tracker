import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import Card from '@/components/Card';
import { CardAddLink } from '@/components/CircleStarts';
import { CircleCovers, CircleGatherings, CircleRoster, CircleSections, GatheringNotes, recordHref } from '@/components/CircleView';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getCircle } from '@/lib/clusterNotebook';
import { circlePeopleHref } from '@/lib/circleStarts';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

/** A circle: what it has done, who is in it now, then the notes on its gatherings. */
export default async function CirclePage({ params, searchParams }: PageProps<'/circles/[id]'>) {
  await requireSignedIn();
  const [{ id }, { saved, deleted, from }] = await Promise.all([params, searchParams]);
  const { data: circle, problem } = await load('getCircle', () => getCircle(decodeURIComponent(id)));
  if (problem) return <ProblemPage problem={problem} />;
  const t = await getTranslations();
  return (
    <>
      {/* Opened from the Accompanying lists: back goes to them. */}
      <AppHeader title={circle.title} back={from === 'accompanying' ? '/?tab=accompanying' : '/'} />
      <Page>
        {(saved || deleted) && (
          <p role="status" className="rounded-lg border border-[#9ae6b4] bg-[#f0fff4] px-4 py-3 text-[15px] text-[#22543d]">
            {t(saved ? 'circle.saved' : 'circle.deleted')}
          </p>
        )}
        <div className="flex flex-col gap-3">
          <CircleCovers circle={circle} />
          {circle.canRecord ? (
            <Link href={recordHref(circle.id)}
              className="btn-primary flex h-12 items-center justify-center rounded-lg text-base font-semibold">
              {t('circle.record')}
            </Link>
          ) : <Hint>{t('record.cannotRecord')}</Hint>}
        </div>
        <CircleSections circle={circle} />
        <CircleGatherings circle={circle} />
        <Card title={t('circle.participating')}
          action={circle.canChangePeople ? <CardAddLink href={circlePeopleHref(circle.id, from)} label={t('circle.changePeople')}>{t('starts.add')}</CardAddLink> : undefined}>
          <CircleRoster circle={circle} />
        </Card>
        <Card title={t('circle.notes')}>
          <GatheringNotes circle={circle} />
        </Card>
        <Hint>{t('circle.notesWhoSees')}</Hint>
      </Page>
    </>
  );
}
