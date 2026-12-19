import Link from 'next/link';
import { SignOutButton } from '@clerk/nextjs';
import { getTranslations } from 'next-intl/server';

export default async function SignOutPage() {
  const t = await getTranslations('signOut');
  return (
    <div className="signin-page">
      <div className="signin-card">
        <h1>{t('title')}</h1>
        <p>{t('body')}</p>
        <div className="flex flex-col gap-2">
          <SignOutButton redirectUrl="/">
            <button type="button" className="signin-btn">{t('confirm')}</button>
          </SignOutButton>
          <Link href="/" className="py-2 text-center text-sm text-slate-500">{t('cancel')}</Link>
        </div>
      </div>
    </div>
  );
}
