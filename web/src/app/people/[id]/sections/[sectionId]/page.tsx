import { getTranslations } from 'next-intl/server';
import AddNote from '@/components/AddNote';
import AppHeader from '@/components/AppHeader';
import Card from '@/components/Card';
import { StudiedWhen, TutoredWhen } from '@/components/MyStudy';
import NoteList from '@/components/NoteList';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getProgress } from '@/lib/clusterNotebook';
import { findSection } from '@/lib/myStudy';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';
import { studyLinks } from '@/lib/studyLinks';

/**
 * A section of another person's study (#87): as a participant (when they studied it) and as a tutor (each gathering
 * where they tutored it, with its note where the caller may read it), then the notes about them on it. Never their own
 * StudyNotes.
 */
export default async function SectionOfPerson({ params }: PageProps<'/people/[id]/sections/[sectionId]'>) {
  await requireSignedIn();
  const { id, sectionId } = await params;
  const individualId = decodeURIComponent(id);
  const sid = decodeURIComponent(sectionId);
  const { data: person, problem } = await load('getProgress', () => getProgress(individualId));
  const found = person && findSection(person.study, sid);
  const owner = { kind: 'person', id: individualId } as const;
  if (problem || !found) return <ProblemPage problem={problem ?? 'notFound'} back={studyLinks(owner).base} />;
  const t = await getTranslations();
  const { book, section } = found;
  return (
    <>
      <AppHeader title={person.displayName} back={studyLinks(owner).book(book.key)}
        subtitle={t('section.where', { book: t('text.bookTitle', { book: book.number, title: book.title }), unit: section.unitNumber, section: section.number })} />
      <Page>
        <StudiedWhen section={section} />
        <TutoredWhen section={section} bookKey={book.key} owner={owner} />
        <Card title={t('section.notes')}>
          <NoteList notes={person.notes.filter(n => n.section?.id === sid)} />
          {person.canAddNote && (
            <div className="px-4 py-3"><AddNote people={[{ id: individualId, displayName: person.displayName }]} sectionId={sid} label={t('note.add')} /></div>
          )}
        </Card>
        <Hint>{t('note.whoSees')}</Hint>
      </Page>
    </>
  );
}
