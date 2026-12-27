import { getTranslations } from 'next-intl/server';
import AddNote from '@/components/AddNote';
import AppHeader from '@/components/AppHeader';
import { StudiedWhen, TutoredWhen } from '@/components/MyStudy';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import SectionNotes from '@/components/SectionNotes';
import { getProgress } from '@/lib/clusterNotebook';
import { findSection } from '@/lib/myStudy';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';
import { openedFrom, studyLinks } from '@/lib/studyLinks';

/**
 * A section of another person's study (#87, #111): every time they studied it and tutored it, the circle the caller
 * came from marked, then one Notes list: the notes of their gatherings as tutor where the caller may read them, and the
 * notes about them on it. Never their own StudyNotes.
 */
export default async function SectionOfPerson({ params, searchParams }: PageProps<'/people/[id]/sections/[sectionId]'>) {
  await requireSignedIn();
  const [{ id, sectionId }, query] = await Promise.all([params, searchParams]);
  const fromCircle = openedFrom(query);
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
        <StudiedWhen section={section} bookKey={book.key} owner={owner} fromCircle={fromCircle} circles={person.study.circles} />
        <TutoredWhen section={section} bookKey={book.key} owner={owner} fromCircle={fromCircle} circles={person.study.circles} />
        {/* A new note is on the section, not a circle (#111). */}
        <SectionNotes section={section} notes={person.notes.filter(n => n.section?.id === sid)} footer={person.canAddNote && (
          <div className="px-4 py-3"><AddNote people={[{ id: individualId, displayName: person.displayName }]} sectionId={sid} label={t('note.add')} /></div>
        )} />
        <Hint>{t('note.whoSees')}</Hint>
      </Page>
    </>
  );
}
