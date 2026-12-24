import { useTranslations } from 'next-intl';

// The mark nucleus-assistant uses for a person SRP doesn't have yet (its PersonSrpDot's look), so the two companion
// apps read alike. Only the exception is marked: no green dot for someone SRP has.

/** A red dot right after the name of someone kept here whom SRP doesn't have yet; nothing for someone SRP has. */
export function SrpDot({ inSrp }: { inSrp: boolean }) {
  const t = useTranslations('srp');
  if (inSrp) return null;
  return (
    <span role="img" aria-label={t('notInSrp')} title={t('notInSrp')}
      className="ml-1 inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#e53e3e] align-middle ring-1 ring-white" />
  );
}
