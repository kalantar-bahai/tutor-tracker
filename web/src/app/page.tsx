import { auth } from '@clerk/nextjs/server';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { displayName, getMe, type Me } from '@/lib/clusterNotebook';

export default async function Home() {
  const { userId } = await auth();
  if (!userId) redirect('/sign-in');

  const t = await getTranslations('home');
  let me: Me | null;
  try {
    me = await getMe();
  } catch (e) {
    console.error('home: getMe failed', e);
    return <Shell>{t('loadFailed')}</Shell>;
  }
  return <Shell>{me ? t('signedInAs', { name: displayName(me) }) : t('notLinked')}</Shell>;
}

async function Shell({ children }: { children: React.ReactNode }) {
  const t = await getTranslations();
  return (
    <main className="mx-auto max-w-xl p-4">
      <header className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-bold">{t('app.name')}</h1>
        <Link href="/signout" className="text-sm text-slate-500">{t('home.signOut')}</Link>
      </header>
      <p>{children}</p>
    </main>
  );
}
