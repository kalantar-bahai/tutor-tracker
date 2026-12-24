import { useTranslations } from 'next-intl';
import type { AccountState } from '@/lib/clusterNotebook/types';
import { SrpDot } from './SrpMarks';

/** Whether a tutor can sign in: a green person with a tick, a grey envelope for an invitation, else nothing. */
export default function SignInIcon({ account }: { account: AccountState }) {
  const t = useTranslations('accompanying');
  if (account === 'none') return null;
  const label = account === 'hasAccount' ? t('canSignIn') : t('invited');
  return (
    <span role="img" aria-label={label} title={label} className="inline-flex shrink-0 align-[-2px]">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        aria-hidden="true" stroke={account === 'hasAccount' ? '#2f855a' : '#718096'}>
        {account === 'hasAccount' ? (
          <>
            <circle cx="9" cy="7" r="4" />
            <path d="M2 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2" />
            <path d="m16 11 2 2 4-4" />
          </>
        ) : (
          <>
            <rect x="2" y="4" width="20" height="16" rx="2" />
            <path d="m22 7-10 6L2 7" />
          </>
        )}
      </svg>
    </span>
  );
}

/** A tutor's name with the icon; someone cluster-notebook doesn't hold gets the name only. A red dot for one SRP doesn't have yet. */
export function TutorName({ name, account, held, inSrp }: { name: string; account: AccountState; held: boolean; inSrp: boolean }) {
  return <span className="inline-flex items-center gap-1">{name}<SrpDot inSrp={inSrp} />{held && <SignInIcon account={account} />}</span>;
}
