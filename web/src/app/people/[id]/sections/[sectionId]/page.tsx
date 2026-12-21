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
  const individualId = decodeURIComponent(id);
  const { data, problem } = await load('getSectionDetail', () => getSectionDetail(individualId, decodeURIComponent(sectionId)));
  if (problem) return <ProblemPage problem={problem} back={`/people/${id}`} />;
  const t = await getTranslations();
  const { book, section, displayName } = data;
  return (
    <>
      <AppHeader title={displayName} back={`/people/${id}?book=${encodeURIComponent(book.key)}`}
        subtitle={t('section.where', { book: t('text.bookTitle', { book: book.number, title: book.title }), unit: section.unitNumber, section: section.number })} />
      <Page>
        <StudyTimes times={data.times} />
        <Card title={t('section.notes')}>
          <NoteList notes={data.notes} />
          {data.canAddNote && (
            <div className="px-4 py-3"><AddNote people={[{ id: individualId, displayName }]} sectionId={section.id} label={t('note.add')} /></div>
          )}
        </Card>
        <Hint>{t('note.whoSees')}</Hint>
      </Page>
    </>
  );
}
