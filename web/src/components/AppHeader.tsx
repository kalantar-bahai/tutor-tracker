import { useTranslations } from 'next-intl';
import BackLink from './BackLink';

/** `back`: where ‹ leads; `alsoBackTo`: other pages (path prefixes) it returns to when the viewer came from one. */
/** `titleAfter`: marks right after the title, such as the dot for someone SRP doesn't have yet. */
/** `backButton`: in place of ‹ as a link, a button of the page's own (a step of the activity screens). */
export default function AppHeader({ title, titleAfter, subtitle, back, alsoBackTo, backButton, children }: {
  title: string; titleAfter?: React.ReactNode; subtitle?: string; back?: string; alsoBackTo?: string[];
  backButton?: { label: string; onClick: () => void }; children?: React.ReactNode;
}) {
  const t = useTranslations('app');
  return (
    <header className="bg-[#2c5282] text-white">
      <div className="mx-auto flex min-h-[68px] max-w-xl items-center gap-3 px-4 py-3">
        {backButton ? (
          <button type="button" aria-label={backButton.label} onClick={backButton.onClick} className="flex h-11 w-11 shrink-0 items-center text-[22px]">‹</button>
        ) : back && <BackLink href={back} label={t('back')} alsoBackTo={alsoBackTo} />}
        <div className="min-w-0 flex-1">
          <h1 className="text-[17px] font-bold">{title}{titleAfter}</h1>
          {subtitle && <p className="text-[13px] text-[#e2e8f0]">{subtitle}</p>}
        </div>
        {children}
      </div>
    </header>
  );
}
