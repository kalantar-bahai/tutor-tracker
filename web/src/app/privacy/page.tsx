import Link from 'next/link';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import LegalContact from '@/components/LegalContact';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations();
  return { title: `${t('privacy.title')} — ${t('app.name')}` };
}

export default async function PrivacyPage() {
  const t = await getTranslations('privacy');
  const legal = await getTranslations('legal');
  return (
    <div className="legal-page">
      <div className="legal-page-body">
        <h1>{t('title')}</h1>
        <p>{t('intro')}</p>
        <h2>{t('holdTitle')}</h2>
        <ul>
          <li>{t('holdNames')}</li>
          <li>{t('holdCircles')}</li>
          <li>{t('holdGatherings')}</li>
          <li>{t('holdNotes')}</li>
        </ul>
        <h2>{t('storedTitle')}</h2>
        <ul>
          <li>{t('storedApi')}</li>
          <li>{t('storedApp')}</li>
          <li>{t('storedSignIn')}</li>
        </ul>
        <h2>{t('whoTitle')}</h2>
        <p>{t('who')}</p>
        <h2>{t('notTitle')}</h2>
        <p>{t('not')}</p>
        <h2>{t('rightsTitle')}</h2>
        <p>{t('rights')} <LegalContact /></p>
        <p className="legal-back-link"><Link href="/">{legal('back')}</Link></p>
      </div>
    </div>
  );
}
