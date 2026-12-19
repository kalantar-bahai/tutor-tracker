import { useTranslations } from 'next-intl';
import AppHeader from '@/components/AppHeader';
import Page from '@/components/Page';

export default function Loading() {
  const t = useTranslations('app');
  return <><AppHeader title={t('name')} /><Page><p role="status">{t('loading')}</p></Page></>;
}
