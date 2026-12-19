import Link from 'next/link';
import { useTranslations } from 'next-intl';

export default function AppHeader({ title, subtitle, back, children }: {
  title: string; subtitle?: string; back?: string; children?: React.ReactNode;
}) {
  const t = useTranslations('app');
  return (
    <header className="bg-[#2c5282] text-white">
      <div className="mx-auto flex min-h-[68px] max-w-xl items-center gap-3 px-4 py-3">
        {back && <Link href={back} aria-label={t('back')} className="flex h-11 w-11 shrink-0 items-center text-[22px]">‹</Link>}
        <div className="min-w-0 flex-1">
          <h1 className="text-[17px] font-bold">{title}</h1>
          {subtitle && <p className="text-[13px] text-[#e2e8f0]">{subtitle}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
