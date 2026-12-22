import Link from 'next/link';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import LegalContact from '@/components/LegalContact';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: `${t('terms.title')} — ${t('app.name')}` };
}

export default async function TermsPage() {
  const t = await getTranslations('terms');
  const legal = await getTranslations('legal');
  return (
    <div className="legal-page">
      <div className="legal-page-body">
        <h1>{t('title')}</h1>
        <p>{t('asIs')}</p>
        <p>{t('use')}</p>
        <p>{t('questions')} <LegalContact /></p>
        <p className="legal-back-link"><Link href="/">{legal('back')}</Link></p>
      </div>
    </div>
  );
}
