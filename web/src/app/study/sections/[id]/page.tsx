import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import MyNote from '@/components/MyNote';
import { bookHref, StudiedWhen } from '@/components/MyStudy';
import Page from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getMyStudy } from '@/lib/clusterNotebook';
import { findSection } from '@/lib/myStudy';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';

/** A section of the caller's own study: where and when they studied it, and their own note on it. */
export default async function MySection({ params }: PageProps<'/study/sections/[id]'>) {
  await requireSignedIn();
  const id = decodeURIComponent((await params).id);
  const { data: study, problem } = await load('getMyStudy', getMyStudy);
  const found = study && findSection(study, id);
  if (problem || !found) return <ProblemPage problem={problem ?? 'notFound'} back="/?tab=study" />;
  const t = await getTranslations('study');
  const { book, section } = found;
  const note = study.notes.find(n => n.sectionId === id);
  return (
    <>
      <AppHeader title={t('sectionTitle', { book: book.number, unit: section.unitNumber, section: section.number })}
        subtitle={book.title} back={bookHref(book.key)} />
      <Page>
        <StudiedWhen occasions={section.occasions} />
        <MyNote sectionId={id} initial={note?.text ?? ''} />
      </Page>
    </>
  );
}
