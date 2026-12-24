import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { HomeTab } from '@/lib/accompanying';

const LABEL = { mine: 'tabMine', study: 'tabStudy', accompanying: 'tabAccompanying' } as const;

/** The home page's views, as links, so they work before any script loads. */
export default function HomeTabs({ tabs, current }: { tabs: HomeTab[]; current: HomeTab }) {
  const t = useTranslations('home');
  const tab = (id: HomeTab) => (
    <Link key={id} href={`/?tab=${id}`} aria-current={current === id ? 'page' : undefined}
      className={`flex h-11 flex-1 items-center justify-center rounded-[8px] text-[15px] font-semibold ${
        current === id ? 'bg-white text-[#2c5282] shadow-sm' : 'text-[#4a5568]'}`}>
      {t(LABEL[id])}
    </Link>
  );
  return (
    <nav aria-label={t('tabs')} className="flex gap-1 rounded-[10px] bg-[#e2e8f0] p-1">
      {tabs.map(tab)}
    </nav>
  );
}
