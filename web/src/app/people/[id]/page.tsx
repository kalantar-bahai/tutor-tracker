import { getTranslations } from 'next-intl/server';
import AddNote from '@/components/AddNote';
import AppHeader from '@/components/AppHeader';
import { BookGrid, BookTabs } from '@/components/BookProgress';
import Card from '@/components/Card';
import ContactDetails from '@/components/ContactDetails';
import NoteList from '@/components/NoteList';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { SrpDot } from '@/components/SrpMarks';
import { getProgress } from '@/lib/clusterNotebook';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

export default async function Person({ params, searchParams }: PageProps<'/people/[id]'>) {
  await requireSignedIn();
  const [{ id }, { book }] = await Promise.all([params, searchParams]);
  const { data: person, problem } = await load('getProgress', () => getProgress(decodeURIComponent(id)));
  if (problem) return <ProblemPage problem={problem} />;
  const t = await getTranslations();
  const chosen = person.books.find(b => b.book.key === book) ?? person.books[0];
  return (
    <>
      {/* Opened from a circle's roster, ‹ returns to that circle. */}
      <AppHeader title={person.displayName} titleAfter={<SrpDot inSrp={person.inSrp} />} back="/" alsoBackTo={['/circles/']} />
      <Page>
        {person.contact && <ContactDetails contact={person.contact} />}
        {chosen ? (
          <>
            <BookTabs individualId={person.individualId} books={person.books} chosenKey={chosen.book.key} />
            <BookGrid individualId={person.individualId} progress={chosen} notes={person.notes} />
          </>
        ) : <Card><p className="p-4 text-[15px]">{t('progress.noBooks')}</p></Card>}
        <Card title={t('progress.notes', { name: person.displayName })}>
          <NoteList notes={person.notes} showSection />
          {person.canAddNote && (
            <div className="px-4 py-3">
              <AddNote people={[{ id: person.individualId, displayName: person.displayName }]} label={t('note.add')} />
            </div>
          )}
        </Card>
        <Hint>{t('note.whoSees')}</Hint>
      </Page>
    </>
  );
}
