'use client';

import { ACTIVITY_TYPES, ActivityUiProvider, CreateFlow, type ActivityUi } from '@kalantar-bahai/activity-ui';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMemo, useRef, useState } from 'react';
import { activityClient, sendChange } from '@/lib/activityClient';
import type { CreatePlace } from '@/lib/clusterNotebook/types';
import ActivityScreen from './ActivityScreen';
import { backReaches } from './BackLink';
import PersonPicker from './PersonPicker';

const STUDY_CIRCLE = ACTIVITY_TYPES.find(type => type.code === 'sc')!;

/**
 * A new study circle (#42): the activity screens' CreateFlow, at one of the places cluster-notebook lets the caller
 * start one in. With several, they choose where first. It ends back at `back`, read again after a save so the card
 * shows the new circle waiting for SRP.
 */
export default function NewCircle({ places, back }: { places: CreatePlace[]; back: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [chosen, setChosen] = useState<CreatePlace | null>(null);
  // Set by send and read by the close that follows it at once, so a ref, not state.
  const sent = useRef(false);
  const ui = useMemo<ActivityUi>(() => ({ client: activityClient(p => t(`problem.${p}`)), Screen: ActivityScreen, PersonPicker }), [t]);

  const leave = () => {
    if (sent.current) {
      router.replace(back);
      router.refresh();
    } else if (backReaches(back)) router.back();
    else router.replace(back);
  };
  const only = places.length === 1 ? places[0] : null;
  const at = chosen ?? only;

  return (
    <ActivityUiProvider value={ui}>
      {at ? (
        <CreateFlow key={at.id} owner={{ place: at.id, name: at.name, cluster: '' }} code="sc" singular={STUDY_CIRCLE.singular} allowNew={false}
          onClose={() => { if (sent.current || only) leave(); else setChosen(null); }}
          send={async body => {
            const problem = await sendChange(body);
            if (problem) return t(`problem.${problem}`);
            sent.current = true;
            return null;
          }} />
      ) : (
        <ActivityScreen title={t('starts.addLabel')} onBack={leave} backLabel={t('app.back')} stay={() => false}>
          {places.length === 0 ? <p className="text-[15px]">{t('starts.nowhere')}</p> : (
            <div className="flex flex-col">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.03em] text-[#4a5568]">{t('starts.where')}</h2>
              {places.map(p => (
                <button key={p.id} type="button" onClick={() => setChosen(p)}
                  className="flex min-h-11 items-center justify-between border-b border-[#edf2f7] py-2 text-left text-[15px] last:border-b-0">
                  <span>{p.name}</span>
                  <span aria-hidden="true" className="text-[#a0aec0]">›</span>
                </button>
              ))}
            </div>
          )}
        </ActivityScreen>
      )}
    </ActivityUiProvider>
  );
}
