import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import { BookHistory, BookSections, ProgressBar } from '@/components/MyStudy';
import Page from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getMyStudy } from '@/lib/clusterNotebook';
import { countOf } from '@/lib/myStudy';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

/** One book of the caller's own study: their progress, its sections, and their circles for it. */
export default async function MyBook({ params }: PageProps<'/study/books/[key]'>) {
  await requireSignedIn();
  const key = decodeURIComponent((await params).key);
  const { data: study, problem } = await load('getMyStudy', getMyStudy);
  const book = study?.books.find(b => b.book.key === key);
  if (problem || !book) return <ProblemPage problem={problem ?? 'notFound'} back="/?tab=study" />;
  const t = await getTranslations();
  const count = countOf(book);
  return (
    <>
      <AppHeader title={t('text.bookHeading', { book: book.book.number, title: book.book.title })} back="/?tab=study" />
      <Page>
        {count.total > 0 && <ProgressBar count={count} />}
        <BookSections book={book} notes={study.notes} />
        <BookHistory circles={study.circles} book={book} />
      </Page>
    </>
  );
}
