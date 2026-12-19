import { useTranslations } from 'next-intl';
import type { Problem } from '@/lib/problem';
import AppHeader from './AppHeader';
import Page from './Page';
import ProblemCard from './ProblemCard';

export default function ProblemPage({ problem, back = '/' }: { problem: Problem; back?: string }) {
  const t = useTranslations('app');
  return <><AppHeader title={t('name')} back={back} /><Page><ProblemCard problem={problem} /></Page></>;
}
