import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import GatheringForm from '@/components/GatheringForm';
import Page from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getCircle, getGathering } from '@/lib/clusterNotebook';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

export default async function EditGathering({ params }: PageProps<'/circles/[id]/gatherings/[gatheringId]'>) {
  await requireSignedIn();
  const { id, gatheringId } = await params;
  const back = `/circles/${id}/gatherings/new`;
  const { data, problem } = await load('getGathering', () =>
    Promise.all([getCircle(decodeURIComponent(id)), getGathering(decodeURIComponent(gatheringId))]));
  if (problem) return <ProblemPage problem={problem} back={back} />;
  const [circle, gathering] = data;
  if (gathering.circleId !== circle.id) return <ProblemPage problem="notFound" back={back} />;
  const t = await getTranslations();
  return (
    <>
      <AppHeader title={t(gathering.canEdit ? 'record.editTitle' : 'record.viewTitle')}
        subtitle={`${circle.book.name} · ${circle.placeName ?? t('text.noPlace')}`} back={back} />
      <Page><GatheringForm circle={circle} gathering={gathering} /></Page>
    </>
  );
}
