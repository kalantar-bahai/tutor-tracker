import Link from 'next/link';
import { SignIn } from '@clerk/nextjs';
import { redirect } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { madeUpData } from '@/lib/madeUpSwitch';

// Catch-all route: Clerk's <SignIn /> needs every sub-step (factor-one, sso-callback, ...) under /sign-in/*.
// Google's OAuth verification checks that the sign-in flow links to the privacy policy and terms.
export default async function SignInPage() {
  if (madeUpData()) redirect('/'); // no Clerk there
  const t = await getTranslations('legal');
  return (
    <div className="signin-page">
      <div>
        <SignIn />
        <div className="signin-legal-links">
          <Link href="/privacy">{t('privacy')}</Link>
          <Link href="/terms">{t('terms')}</Link>
        </div>
      </div>
    </div>
  );
}
