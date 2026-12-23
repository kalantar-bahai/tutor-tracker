import type { CircleOverview } from './clusterNotebook/types';

/** No gathering for this long or more marks a circle (and its date) in orange. */
export const QUIET_DAYS = 42;

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

/** Whether a last gathering on `date` (YYYY-MM-DD) was 6 weeks or more before `today`. Never for no gathering. */
export function isQuiet(date: string | null, today: string): boolean {
  return date !== null && dayNumber(today) - dayNumber(date) >= QUIET_DAYS;
}

/** The cluster's time zone: its gatherings' dates are its calendar days. */
export const CLUSTER_TIME_ZONE = 'America/New_York';

/** Today as a calendar day, YYYY-MM-DD, in the cluster's time zone (a UTC day would start at 7 pm there). */
export function todayOf(now: Date, timeZone = CLUSTER_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/**
 * Circles by place, places in alphabetical order. Within a place, open circles come before completed ones; among each, a
 * circle with no gathering yet comes first, then the oldest last gathering; ties by name.
 */
export function byPlace(circles: CircleOverview[]): { place: string; circles: CircleOverview[] }[] {
  const places = new Map<string, CircleOverview[]>();
  for (const c of circles) places.set(c.place, [...(places.get(c.place) ?? []), c]);
  const order = (a: CircleOverview, b: CircleOverview) =>
    Number(a.completed) - Number(b.completed)
    || (a.lastGatheringOn ?? '').localeCompare(b.lastGatheringOn ?? '') || a.title.localeCompare(b.title);
  return [...places.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([place, list]) => ({ place, circles: list.sort(order) }));
}

export type HomeTab = 'mine' | 'accompanying';

/** The home tab: the one asked for; without one, Accompanying for someone who accompanies but tutors no circle. */
export function tabOf(asked: unknown, accompanies: boolean, tutorsNone: boolean): HomeTab {
  if (!accompanies) return 'mine';
  if (asked === 'mine' || asked === 'accompanying') return asked;
  return tutorsNone ? 'accompanying' : 'mine';
}
