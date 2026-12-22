import { getTranslations } from 'next-intl/server';
import AppHeader from '@/components/AppHeader';
import Page from '@/components/Page';
import ProblemCard from '@/components/ProblemCard';

/** An address that is no page of the app. */
export default async function NotFound() {
  const t = await getTranslations('app');
  return <><AppHeader title={t('name')} back="/" /><Page><ProblemCard problem="noPage" /></Page></>;
}
