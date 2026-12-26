import { getTranslations } from 'next-intl/server';
import AddNote from '@/components/AddNote';
import AppHeader from '@/components/AppHeader';
import Card from '@/components/Card';
import ContactDetails from '@/components/ContactDetails';
import { AllBooks, BookPanel } from '@/components/MyStudy';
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
  // Their study as My study shows the caller's (#87): the squares, and the book chosen by `?book=` below them.
  const owner = { kind: 'person', id: person.individualId } as const;
  const chosen = person.study.books.find(b => b.book.key === book);
  return (
    <>
      {/* Opened from a circle's roster, ‹ returns to that circle. */}
      <AppHeader title={person.displayName} titleAfter={<SrpDot inSrp={person.inSrp} />} back="/" alsoBackTo={['/circles/']} />
      <Page>
        {person.contact && <ContactDetails contact={person.contact} />}
        {person.study.books.length === 0 ? <Card><p className="p-4 text-[15px]">{t('progress.noBooks')}</p></Card> : (
          <>
            <AllBooks study={person.study} chosen={chosen?.book.key ?? null} check owner={owner} inSrp={person.inSrp} />
            {chosen && <BookPanel study={person.study} book={chosen} owner={owner} />}
          </>
        )}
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
