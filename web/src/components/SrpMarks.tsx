import { useTranslations } from 'next-intl';

// The marks nucleus-assistant uses for a person SRP doesn't have yet (its PersonSrpDot and ArchivedTag's look), so the
// two companion apps read alike. Only the exception is marked: no green dot for someone SRP has.

/** A red dot right after the name of someone kept here whom SRP doesn't have yet; nothing for someone SRP has. */
export function SrpDot({ inSrp }: { inSrp: boolean }) {
  const t = useTranslations('srp');
  if (inSrp) return null;
  return (
    <span role="img" aria-label={t('notInSrp')} title={t('notInSrp')}
      className="ml-1 inline-block h-[7px] w-[7px] shrink-0 rounded-full bg-[#e53e3e] align-middle ring-1 ring-white" />
  );
}

/** Someone here who may be the same as a person SRP lists on this circle (the two stay apart). */
export function PossibleMatchTag() {
  const t = useTranslations('srp');
  return (
    <span title={t('possibleMatchWhy')} aria-label={`${t('possibleMatch')}: ${t('possibleMatchWhy')}`}
      className="ml-[6px] whitespace-nowrap rounded-[8px] bg-[#edf2f7] px-[6px] py-[1px] text-[11px] text-[#4a5568]">
      {t('possibleMatch')}
    </span>
  );
}

/** Both marks, for after a person's name. */
export default function SrpMarks({ inSrp, possibleMatch = false }: { inSrp: boolean; possibleMatch?: boolean }) {
  return <><SrpDot inSrp={inSrp} />{possibleMatch && <PossibleMatchTag />}</>;
}
