'use client';

import { useSyncExternalStore } from 'react';
import { useFormatter } from 'next-intl';

const noChanges = () => () => {};

/** The day of a moment (an ISO time), in the phone's own time zone: known only in the browser. */
export default function LocalDay({ at }: { at: string }) {
  const format = useFormatter();
  const zone = useSyncExternalStore(noChanges, () => Intl.DateTimeFormat().resolvedOptions().timeZone, () => '');
  if (!zone) return null;
  return format.dateTime(new Date(at), { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: zone });
}
