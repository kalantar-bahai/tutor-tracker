'use client';

import { useTranslations } from 'next-intl';
import AppHeader from '@/components/AppHeader';
import Card from '@/components/Card';
import Page from '@/components/Page';

/** An unexpected error on a page. Problems cluster-notebook reports have their own messages (lib/problem.ts). */
export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('error');
  const app = useTranslations('app');
  return (
    <>
      <AppHeader title={app('name')} back="/" />
      <Page>
        <Card>
          <div className="flex flex-col gap-3 p-4">
            <p role="alert" className="text-[15px]">{t('body')}</p>
            <button type="button" onClick={reset} className="btn-primary h-11">{t('retry')}</button>
          </div>
        </Card>
      </Page>
    </>
  );
}
