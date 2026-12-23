import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import Card from '@/components/Card';
import { CircleCovers, CircleRoster, CircleSections, GatheringNotes } from '@/components/CircleView';
import EarlierGatherings from '@/components/EarlierGatherings';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getCircle } from '@/lib/clusterNotebook';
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
            <Link href={`/circles/${encodeURIComponent(circle.id)}/gatherings/new`}
              className="btn-primary flex h-12 items-center justify-center rounded-lg text-base font-semibold">
              {t('circle.record')}
            </Link>
          ) : <Hint>{t('record.cannotRecord')}</Hint>}
        </div>
        <CircleSections circle={circle} />
        <EarlierGatherings circleId={circle.id} gatherings={circle.gatherings} title={t('circle.gatherings')} />
        <Card title={t('circle.participating')}>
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
