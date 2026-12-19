import type { Metadata } from 'next';
import { ClerkProvider } from '@clerk/nextjs';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { madeUpData } from '@/lib/madeUpSwitch';
import './globals.css';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('app');
  return { title: t('name'), description: t('description') };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const content = <NextIntlClientProvider>{children}</NextIntlClientProvider>;
  return (
    // suppressHydrationWarning: some mobile browsers add attributes to <html> before React hydrates.
    <html lang={await getLocale()} suppressHydrationWarning>
      <body>
        {madeUpData() ? content : <ClerkProvider>{content}</ClerkProvider>}
      </body>
    </html>
  );
}
