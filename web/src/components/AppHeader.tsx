import { useTranslations } from 'next-intl';
import BackLink from './BackLink';

/** `back`: where ‹ leads; `alsoBackTo`: other pages (path prefixes) it returns to when the viewer came from one. */
export default function AppHeader({ title, subtitle, back, alsoBackTo, children }: {
  title: string; subtitle?: string; back?: string; alsoBackTo?: string[]; children?: React.ReactNode;
}) {
  const t = useTranslations('app');
  return (
    <header className="bg-[#2c5282] text-white">
      <div className="mx-auto flex min-h-[68px] max-w-xl items-center gap-3 px-4 py-3">
        {back && <BackLink href={back} label={t('back')} alsoBackTo={alsoBackTo} />}
        <div className="min-w-0 flex-1">
          <h1 className="text-[17px] font-bold">{title}</h1>
          {subtitle && <p className="text-[13px] text-[#e2e8f0]">{subtitle}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
