'use client';

import Link from 'next/link';
import { NextIntlClientProvider, useTranslations } from 'next-intl';
import { DEFAULT_LOCALE } from '@/i18n/request';
import messages from '../../messages/en.json';
import './globals.css';

/** When the root layout itself fails: it replaces the layout, so it brings its own <html> and text. */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang={DEFAULT_LOCALE}>
      <body>
        <NextIntlClientProvider locale={DEFAULT_LOCALE} messages={messages} timeZone="UTC">
          <Failed reset={reset} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

function Failed({ reset }: { reset: () => void }) {
  const t = useTranslations();
  return (
    <>
      <header className="bg-[#2c5282] text-white">
        <div className="mx-auto flex min-h-[68px] max-w-xl items-center px-4 py-3"><h1 className="text-[17px] font-bold">{t('app.name')}</h1></div>
      </header>
      <main className="mx-auto flex max-w-xl flex-col gap-3 p-4">
        <p role="alert" className="text-[15px]">{t('error.body')}</p>
        {/* A full load: the layout failed, so a client-side retry may not be enough. */}
        <button type="button" onClick={() => { reset(); window.location.reload(); }} className="btn-primary h-11">{t('error.retry')}</button>
        <Link href="/" className="text-sm font-semibold text-[#2c5282]">{t('error.home')}</Link>
      </main>
    </>
  );
}
