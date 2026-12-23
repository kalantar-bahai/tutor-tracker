import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { HomeTab } from '@/lib/accompanying';

/** The home page's two views, as links, so they work before any script loads. */
export default function HomeTabs({ current }: { current: HomeTab }) {
  const t = useTranslations('home');
  const tab = (id: HomeTab, href: string, label: string) => (
    <Link href={href} aria-current={current === id ? 'page' : undefined}
      className={`flex h-11 flex-1 items-center justify-center rounded-[8px] text-[15px] font-semibold ${
        current === id ? 'bg-white text-[#2c5282] shadow-sm' : 'text-[#4a5568]'}`}>
      {label}
    </Link>
  );
  return (
    <nav aria-label={t('tabs')} className="flex gap-1 rounded-[10px] bg-[#e2e8f0] p-1">
      {tab('mine', '/?tab=mine', t('tabMine'))}
      {tab('accompanying', '/?tab=accompanying', t('tabAccompanying'))}
    </nav>
  );
}
