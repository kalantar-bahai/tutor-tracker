import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import MyNote from '@/components/MyNote';
import { bookHref, StudiedWhen, TutoredWhen } from '@/components/MyStudy';
import SectionNotes from '@/components/SectionNotes';
import Page from '@/components/Page';
import ProblemPage from '@/components/ProblemPage';
import { getMyStudy } from '@/lib/clusterNotebook';
import { findSection } from '@/lib/myStudy';
import { load } from '@/lib/problem';
import { requireSignedIn } from '@/lib/session';
import { openedFrom } from '@/lib/studyLinks';

/**
 * A section of the caller's own study (#111, owner's Q56): every time they studied it and tutored it, the circle they
 * came from marked, then one Notes list: their own note, and their gatherings' notes as tutor.
 */
export default async function MySection({ params, searchParams }: PageProps<'/study/sections/[id]'>) {
  await requireSignedIn();
  const id = decodeURIComponent((await params).id);
  const fromCircle = openedFrom(await searchParams);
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
        <StudiedWhen section={section} bookKey={book.key} fromCircle={fromCircle} circles={study.circles} />
        <TutoredWhen section={section} bookKey={book.key} fromCircle={fromCircle} circles={study.circles} />
        <SectionNotes section={section} top={<MyNote sectionId={id} initial={note?.text ?? ''} />} />
      </Page>
    </>
  );
}
