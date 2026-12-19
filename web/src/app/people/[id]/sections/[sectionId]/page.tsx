import { getTranslations } from 'next-intl/server';
import AddNote from '@/components/AddNote';
import AppHeader from '@/components/AppHeader';
import Card from '@/components/Card';
import NoteList from '@/components/NoteList';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import StudyTimes from '@/components/StudyTimes';
import { getSectionDetail } from '@/lib/clusterNotebook';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

export default async function SectionOfPerson({ params }: PageProps<'/people/[id]/sections/[sectionId]'>) {
  await requireSignedIn();
  const { id, sectionId } = await params;
  const personId = decodeURIComponent(id);
  const { data, problem } = await load('getSectionDetail', () => getSectionDetail(personId, decodeURIComponent(sectionId)));
  if (problem) return <ProblemPage problem={problem} back={`/people/${id}`} />;
  const t = await getTranslations();
  const { section, displayName } = data;
  return (
    <>
      <AppHeader title={displayName} back={`/people/${id}?book=${encodeURIComponent(section.bookId)}`}
        subtitle={t('section.where', { book: section.bookName, unit: section.unitNumber, section: section.number })} />
      <Page>
        <StudyTimes times={data.times} />
        <Card title={t('section.notes')}>
          <NoteList notes={data.notes} />
          <div className="px-4 py-3"><AddNote people={[{ id: personId, displayName }]} sectionId={section.id} label={t('note.add')} /></div>
        </Card>
        <Hint>{t('note.whoSees')}</Hint>
      </Page>
    </>
  );
}
