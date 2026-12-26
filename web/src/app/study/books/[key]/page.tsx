import { redirect } from 'next/navigation';
import { bookHref } from '@/components/MyStudy';

/** A book of My study now opens below its squares (#87); an older link to its own page goes there. */
export default async function MyBook({ params }: PageProps<'/study/books/[key]'>) {
  redirect(bookHref(decodeURIComponent((await params).key)));
}
