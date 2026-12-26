import Link from 'next/link';
import { SignIn } from '@clerk/nextjs';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { needsTokenRefresh, signInCantWork, verdictOf } from '@/lib/clerkAuth';
import { madeUpData } from '@/lib/madeUpSwitch';
import RefreshSession from './RefreshSession';

// Catch-all route: Clerk's <SignIn /> needs every sub-step (factor-one, sso-callback, ...) under /sign-in/*.
// Google's OAuth verification checks that the sign-in flow links to the privacy policy and terms.
export default async function SignInPage() {
  if (madeUpData()) redirect('/'); // no Clerk there
  const t = await getTranslations();
  const verdict = verdictOf(await headers());
  // The browser is signed in but the server can't verify it: <SignIn /> would send it back to `/`, and round again.
  const names = (await cookies()).getAll().map(c => c.name);
  const failed = signInCantWork(verdict, names);
  // Its token expired and the server couldn't refresh it (#98): the browser does, then goes back.
  const refresh = !failed && needsTokenRefresh(verdict, names);
  const tf = await getTranslations('signInFailed');
  return (
    <div className="signin-page">
      <div>
        {failed ? <SignInFailed reason={verdict.reason} t={tf} />
          : refresh ? <RefreshSession working={tf('refreshing')} failed={<SignInFailed reason={verdict.reason} t={tf} />} />
          : <SignIn />}
        <div className="signin-legal-links">
          <Link href="/privacy">{t('legal.privacy')}</Link>
          <Link href="/terms">{t('legal.terms')}</Link>
        </div>
      </div>
    </div>
  );
}

function SignInFailed({ reason, t }: { reason: string; t: Awaited<ReturnType<typeof getTranslations<'signInFailed'>>> }) {
  return (
    <div className="signin-card" role="alert">
      <h1>{t('title')}</h1>
      <p>{t('body')}</p>
      <div className="flex flex-col gap-2">
        <Link href="/" className="signin-btn flex items-center justify-center">{t('retry')}</Link>
        <Link href="/signout" className="py-2 text-center text-sm text-slate-500">{t('signOut')}</Link>
      </div>
      <small className="mt-3 block text-xs text-slate-400">{t('reason', { reason })}</small>
    </div>
  );
}
