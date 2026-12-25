'use client';

import { ACTIVITY_TYPES, ActivityUiProvider, CreateFlow, FindPicker, FlowScreen, type FindGroup } from '@kalantar-bahai/activity-ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { sendChange } from '@/lib/activityClient';
import type { CreateArea, CreatePlace } from '@/lib/clusterNotebook/types';
import { useTutorActivityUi } from './ActivitySlots';
import { backReaches } from './BackLink';

const STUDY_CIRCLE = ACTIVITY_TYPES.find(type => type.code === 'sc')!;
// The place list's groups, in this order; one left empty isn't shown.
const KINDS = ['nucleus', 'locality', 'other'] as const;
// An Area's option in the first list: never a place itself (cluster-notebook #595), only the way to its own list.
const AREA = 'area:';
// As the shared screens' own field labels (activity-ui's CreateFlow), above the search box.
const WHERE_LABEL = { fontSize: 13, fontWeight: 600, color: '#4a5568', textTransform: 'uppercase', letterSpacing: '0.03em' } as const;

/**
 * A new study circle (#42): the activity screens' CreateFlow, at one of the places cluster-notebook lets the caller
 * start one in. With several, they choose where first; an Area there (#68, owner's Q34 A) opens a second list of just
 * the places it leads to, and Back returns to the first. It ends back at `back`, read again after a save so the card
 * shows the new circle waiting for SRP.
 */
export default function NewCircle({ places, areas, back }: { places: CreatePlace[]; areas: CreateArea[]; back: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [area, setArea] = useState<CreateArea | null>(null);
  const [chosen, setChosen] = useState<CreatePlace | null>(null);
  // Set by send and read by the close that follows it at once, so a ref, not state.
  const sent = useRef(false);
  const ui = useTutorActivityUi();

  const leave = () => {
    if (sent.current) {
      router.replace(back);
      router.refresh();
    } else if (backReaches(back)) router.back();
    else router.replace(back);
  };
  const only = places.length === 1 ? places[0] : null;
  const at = chosen ?? only;
  // A tutor may have every nucleus and locality in the cluster: found by typing (#50), nuclei and localities apart.
  const byKind = (among: CreatePlace[]): FindGroup[] => KINDS
    .map(kind => ({ label: t(`starts.kinds.${kind}`), options: among.filter(p => p.kind === kind).map(p => ({ value: p.id, label: p.name })) }))
    .filter(g => g.options.length > 0);
  const groups: FindGroup[] = [
    ...byKind(places),
    ...(areas.length > 0 ? [{ label: t('starts.kinds.area'), options: areas.map(a => ({ value: `${AREA}${a.id}`, label: a.name })) }] : []),
  ];
  const pick = (value: string) => {
    if (value.startsWith(AREA)) setArea(areas.find(a => a.id === value.slice(AREA.length)) ?? null);
    else setChosen(places.find(p => p.id === value) ?? null);
  };

  return (
    <ActivityUiProvider value={ui}>
      {at ? (
        <CreateFlow key={at.id} owner={{ place: at.id, name: at.name, cluster: at.clusterName ?? '' }} code="sc" singular={STUDY_CIRCLE.singular} allowNew
          onClose={() => { if (sent.current || only) leave(); else setChosen(null); }}
          // Cancel on any step leaves the whole flow; step 1's Back (onClose) returns to the Where list.
          onCancel={leave}
          send={async body => {
            const problem = await sendChange(body);
            if (problem) return t(`problem.${problem}`);
            sent.current = true;
            return null;
          }} />
      ) : area ? (
        // An Area's own list: its nuclei, then its locality or localities. Back returns to the first list.
        <FlowScreen key={area.id} title={t('starts.addLabel')} onBack={() => setArea(null)} backLabel={t('app.back')} secondary={{ label: t('starts.cancel'), onClick: leave }}>
          <FindPicker id="new-circle-area-where" label={t('starts.areaWhere', { area: area.name })} labelStyle={WHERE_LABEL} groups={byKind(area.places)} value=""
            onChange={id => setChosen(area.places.find(p => p.id === id) ?? null)} />
        </FlowScreen>
      ) : (
        // The shared screens' FlowScreen, so Cancel under the list is the same as on every step after it (#52).
        <FlowScreen title={t('starts.addLabel')} onBack={leave} backLabel={t('app.back')} secondary={{ label: t('starts.cancel'), onClick: leave }}>
          {places.length === 0 ? <p className="text-[15px]">{t('starts.nowhere')}</p> : (
            <FindPicker id="new-circle-where" label={t('starts.where')} labelStyle={WHERE_LABEL} groups={groups} value=""
              onChange={pick} />
          )}
        </FlowScreen>
      )}
    </ActivityUiProvider>
  );
}
