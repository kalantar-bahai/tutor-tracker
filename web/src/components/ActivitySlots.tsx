'use client';

import type { ActivityUi, AddNewProps, PersonLineProps, PersonNameProps } from '@kalantar-bahai/activity-ui';
import { useTranslations } from 'next-intl';
import { useMemo } from 'react';
import { activityClient } from '@/lib/activityClient';
import ActivityScreen from './ActivityScreen';
import SrpMarks from './SrpMarks';

// What this app gives the shared activity screens (#42): its client, its screen, and how it shows people.

/** A name as this app shows it everywhere: with the red dot for someone SRP doesn't have, and "Possible match". */
export function PersonName({ name, inSrp, possibleMatch }: PersonNameProps) {
  return <>{name}<SrpMarks inSrp={inSrp} possibleMatch={possibleMatch} /></>;
}

/** A search result: the name, and under it their place and age group, to tell same-named people apart. */
export function PersonLine({ person, note }: PersonLineProps) {
  const t = useTranslations('picker');
  const details = [person.place, person.ageCategory && t(`age.${person.ageCategory}`)].filter(Boolean).join(' · ');
  return (
    <span className="flex min-h-11 flex-col justify-center text-left">
      <span className="text-[15px] text-[#2d3748]"><PersonName name={person.name} inSrp={person.inSrp} />{note && ` ${note}`}</span>
      {details && <span className="text-[13px] text-[#4a5568]">{details}</span>}
    </span>
  );
}

/** "Add “name”…": not offered yet; a person SRP doesn't have comes with the create-person form (#42 step 3). */
export const AddNew: (props: AddNewProps) => null = () => null;

/** The ActivityUi for this app's pages, its errors in this app's words. */
export function useTutorActivityUi(): ActivityUi {
  const t = useTranslations('problem');
  return useMemo(() => ({ client: activityClient(p => t(p)), Screen: ActivityScreen, PersonName, PersonLine, AddNew }), [t]);
}
