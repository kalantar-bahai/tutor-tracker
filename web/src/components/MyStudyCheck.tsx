'use client';

import { ActivityUiProvider, HistoryStatus, usePersonCheck } from '@kalantar-bahai/activity-ui';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { ME } from '@/lib/activityClient';
import { CLUSTER_TIME_ZONE } from '@/lib/accompanying';
import { useTutorActivityUi } from './ActivitySlots';


/**
 * My study's check of the person's own SRP record (Q35 B): asked for once when My study opens, then read every 15 s
 * until done (activity-ui's usePersonCheck), shown as one quiet line ("Looking for additional records…", "Checked
 * 5 min ago"). No Try again (#85): cluster-notebook asks SRP again by itself, at most once a day, so a failure says when
 * ("Couldn't check. Will try again tomorrow at 3:15 PM.", in the cluster's time zone), and the next opening asks. Once a check it waited for is done, the page is read again once, so
 * what it found shows in place; this component keeps its state through that, so it doesn't ask again.
 */
export default function MyStudyCheck({ person, inSrp = true }: { person?: string; inSrp?: boolean }) {
  const ui = useTutorActivityUi();
  return <ActivityUiProvider value={ui}><CheckLine person={person ?? ME} inSrp={inSrp} /></ActivityUiProvider>;
}

// Another person's (#87): asked when their page opens; cluster-notebook asks SRP at most once a day for each person.
function CheckLine({ person, inSrp }: { person: string; inSrp: boolean }) {
  const check = usePersonCheck(person, inSrp, true);
  const router = useRouter();
  const waited = useRef(false);
  const status = check.state.s?.status;
  useEffect(() => {
    if (status === 'PENDING' || status === 'RUNNING') waited.current = true;
    else if (status === 'DONE' && waited.current) {
      waited.current = false;
      router.refresh();
    }
  }, [status, router]);
  return <div className="px-4 py-2 empty:hidden"><HistoryStatus check={check} retry="auto" timeZone={CLUSTER_TIME_ZONE} /></div>;
}
