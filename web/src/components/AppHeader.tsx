import { useTranslations } from 'next-intl';
import BackLink from './BackLink';

export default function AppHeader({ title, subtitle, back, children }: {
  title: string; subtitle?: string; back?: string; children?: React.ReactNode;
}) {
  const t = useTranslations('app');
  return (
    <header className="bg-[#2c5282] text-white">
      <div className="mx-auto flex min-h-[68px] max-w-xl items-center gap-3 px-4 py-3">
        {back && <BackLink href={back} label={t('back')} />}
        <div className="min-w-0 flex-1">
          <h1 className="text-[17px] font-bold">{title}</h1>
          {subtitle && <p className="text-[13px] text-[#e2e8f0]">{subtitle}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
