import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ClerkProvider } from '@clerk/nextjs';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { NavTracker } from '@/components/BackLink';
import { madeUpData } from '@/lib/madeUpSwitch';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  return { title: t('name'), description: t('description') };
}

// In code rather than NEXT_PUBLIC_CLERK_SIGN_IN_URL / ..._FALLBACK_REDIRECT_URL: they never change, and those variables
// are copied into the build, so a missing or mistyped one would only show after a redeploy. signInUrl points Clerk's own
// links at our page and not Clerk's hosted one; "/" is where a sign-in without a redirect_url goes.
const clerkUrls = { signInUrl: '/sign-in', signInFallbackRedirectUrl: '/' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const content = <NextIntlClientProvider><Suspense><NavTracker /></Suspense>{children}</NextIntlClientProvider>;
  return (
    // suppressHydrationWarning: some mobile browsers add attributes to <html> before React hydrates.
    <html lang={await getLocale()} suppressHydrationWarning>
      <body>
        {madeUpData() ? content : <ClerkProvider {...clerkUrls}>{content}</ClerkProvider>}
      </body>
    </html>
  );
}
