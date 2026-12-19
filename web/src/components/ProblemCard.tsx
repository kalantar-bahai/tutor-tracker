import { useTranslations } from 'next-intl';
import type { Problem } from '@/lib/problem';
import Card from './Card';

export default function ProblemCard({ problem }: { problem: Problem }) {
  const t = useTranslations('problem');
  return <Card><p role="alert" className="p-4 text-[15px]">{t(problem)}</p></Card>;
}
