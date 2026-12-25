'use client';

import {
  AddPerson, individualDisplayName, type ActivityUi, type AddNewProps, type PersonDetails, type PersonLineProps, type PersonNameProps,
} from '@kalantar-bahai/activity-ui';
import { useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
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

/** Someone just made, as the person search picks them: kept here only, so SRP doesn't have them yet. */
export function madePerson(d: PersonDetails) {
  return {
    id: d.individual.id, name: individualDisplayName(d.individual), place: d.individual.place?.name ?? '',
    homeNucleus: d.homeNucleus?.name ?? null, inSrp: false, ageCategory: d.individual.ageCategory ?? null, made: true,
  };
}

/**
 * "Add “name”…" under the search results (#42 step 3): activity-ui's Add person, which cluster-notebook gives a tutor as
 * their own form (addsAsTutor): the place required, from where they may start a circle, and no note. The person is
 * kept here only (the red dot) until an administrator sends them to SRP. Offered only where the cluster is known.
 */
export function AddNew({ name, owner, require, onPicked }: AddNewProps) {
  const t = useTranslations('people');
  const [open, setOpen] = useState(false);
  if (!('place' in owner) || !owner.cluster) return null;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        className="min-h-11 px-0.5 py-1.5 text-left text-[15px] font-semibold text-[#2b6cb0]">
        {t('addNew', { name: name.trim() })}
      </button>
      {open && (
        <AddPerson clusters={[owner.cluster]} startName={name} require={require} at={owner}
          onMade={d => onPicked(madePerson(d))}
          onExisting={m => onPicked({ id: m.id, name: m.name, place: m.where, homeNucleus: m.nucleus ?? null, inSrp: m.inSrp })}
          onClose={() => setOpen(false)} />
      )}
    </>
  );
}

/** The ActivityUi for this app's pages, its errors in this app's words. */
export function useTutorActivityUi(): ActivityUi {
  const t = useTranslations('problem');
  return useMemo(() => ({ client: activityClient(p => t(p)), Screen: ActivityScreen, PersonName, PersonLine, AddNew }), [t]);
}
