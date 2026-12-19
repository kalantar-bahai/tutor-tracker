import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import EarlierGatherings from '@/components/EarlierGatherings';
import GatheringForm from '@/components/GatheringForm';
import Page from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getCircle } from '@/lib/clusterNotebook';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

export default async function NewGathering({ params }: PageProps<'/circles/[id]/gatherings/new'>) {
  await requireSignedIn();
  const id = decodeURIComponent((await params).id);
  const { data: circle, problem } = await load('getCircle', () => getCircle(id));
  if (problem) return <ProblemPage problem={problem} />;
  const t = await getTranslations();
  return (
    <>
      <AppHeader title={t('record.title')} subtitle={`${circle.book.name} · ${circle.placeName ?? t('text.noPlace')}`} back="/" />
      <Page>
        <GatheringForm circle={circle} />
        <EarlierGatherings circleId={circle.id} gatherings={circle.gatherings} />
      </Page>
    </>
  );
}
