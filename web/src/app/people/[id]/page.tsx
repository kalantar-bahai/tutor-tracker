import { getTranslations } from 'next-intl/server';
import AddNote from '@/components/AddNote';
import AppHeader from '@/components/AppHeader';
import { BookGrid, BookTabs } from '@/components/BookProgress';
import Card from '@/components/Card';
import NoteList from '@/components/NoteList';
import Page, { Hint } from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getProgress } from '@/lib/clusterNotebook';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

export default async function Person({ params, searchParams }: PageProps<'/people/[id]'>) {
  await requireSignedIn();
  const [{ id }, { book }] = await Promise.all([params, searchParams]);
  const { data: person, problem } = await load('getProgress', () => getProgress(decodeURIComponent(id)));
  if (problem) return <ProblemPage problem={problem} />;
  const t = await getTranslations();
  const chosen = person.books.find(b => b.book.id === book) ?? person.books[0];
  return (
    <>
      <AppHeader title={person.displayName} subtitle={t('progress.inCircles', { count: person.myCircleCount })} back="/" />
      <Page>
        {chosen ? (
          <>
            <BookTabs personId={person.id} books={person.books} chosenId={chosen.book.id} />
            <BookGrid personId={person.id} progress={chosen} />
          </>
        ) : <Card><p className="p-4 text-[15px]">{t('progress.noBooks')}</p></Card>}
        <Card title={t('progress.notes', { name: person.displayName })}>
          <NoteList notes={person.notes} showSection />
          <div className="px-4 py-3"><AddNote people={[person]} label={t('note.add')} /></div>
        </Card>
        <Hint>{t('note.whoSees')}</Hint>
      </Page>
    </>
  );
}
