import type { BookRef, CircleOverview } from './clusterNotebook/types';
import { nameMatches } from './search';

/** The cluster's time zone: its gatherings' dates are its calendar days. */
export const CLUSTER_TIME_ZONE = 'America/New_York';

/** Today as a calendar day, YYYY-MM-DD, in the cluster's time zone (a UTC day would start at 7 pm there). */
export function todayOf(now: Date, timeZone = CLUSTER_TIME_ZONE): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find(p => p.type === type)!.value;
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export type Status = 'active' | 'completed' | 'all';

/** The Book menu's value for "All books", and for circles whose study item matches no book. */
export const ALL_BOOKS = '';
export const NO_BOOK = '-';

const bookValue = (c: CircleOverview) => c.book?.key ?? NO_BOOK;

export const byStatus = (circles: CircleOverview[], status: Status) =>
  circles.filter(c => status === 'all' || c.completed === (status === 'completed'));

/** What the filters leave: a place is matched exactly, so a locality's neighborhoods keep their own circles. */
export function filterCircles(circles: CircleOverview[], f: { status: Status; placeId: string | null; book: string }) {
  return byStatus(circles, f.status)
    .filter(c => (f.placeId === null || c.placeId === f.placeId) && (f.book === ALL_BOOKS || bookValue(c) === f.book));
}

/** The places circles are grouped under whose name has every word typed, with how many circles each has. */
export function placeMatches(circles: CircleOverview[], typed: string): { id: string; name: string; count: number }[] {
  if (typed.trim() === '') return [];
  const places = new Map<string, { id: string; name: string; count: number }>();
  for (const c of circles) {
    const place = places.get(c.placeId) ?? { id: c.placeId, name: c.place, count: 0 };
    place.count += 1;
    places.set(c.placeId, place);
  }
  return [...places.values()].filter(p => nameMatches(p.name, typed)).sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * The Book menu, after "All books": the books among `circles`, in book order, then any that match no book. The book
 * chosen stays listed, found in `all`, though the other filters have left none of its circles.
 */
export function bookOptions(circles: CircleOverview[], chosen: string, all: CircleOverview[]): { value: string; book: BookRef | null }[] {
  const found = new Map<string, BookRef | null>();
  for (const c of circles) found.set(bookValue(c), c.book);
  if (chosen !== ALL_BOOKS && !found.has(chosen)) {
    const c = all.find(other => bookValue(other) === chosen);
    if (c) found.set(chosen, c.book);
  }
  return [...found.entries()]
    .map(([value, book]) => ({ value, book }))
    .sort((a, b) => (a.book === null ? 1 : 0) - (b.book === null ? 1 : 0)
      || (a.book && b.book ? a.book.number - b.book.number || a.book.key.localeCompare(b.book.key) : 0));
}

/** Circles by place, places in alphabetical order; within a place, the oldest start first, no start date last. */
export function byPlace(circles: CircleOverview[]): { id: string; place: string; circles: CircleOverview[] }[] {
  const places = new Map<string, { id: string; place: string; circles: CircleOverview[] }>();
  for (const c of circles) {
    const group = places.get(c.placeId) ?? { id: c.placeId, place: c.place, circles: [] };
    group.circles.push(c);
    places.set(c.placeId, group);
  }
  const order = (a: CircleOverview, b: CircleOverview) =>
    (a.startedOn === null ? 1 : 0) - (b.startedOn === null ? 1 : 0)
    || (a.startedOn ?? '').localeCompare(b.startedOn ?? '') || a.title.localeCompare(b.title);
  return [...places.values()]
    .sort((a, b) => a.place.localeCompare(b.place) || a.id.localeCompare(b.id))
    .map(group => ({ ...group, circles: group.circles.sort(order) }));
}

/** How long ago a circle started, for its colour: under 6 months, from 6 months, from a year. */
export type Age = 'young' | 'halfYear' | 'year';

/** Whole calendar months from `start` to `today` (YYYY-MM-DD): Sep 7 to Mar 7 is 6, to Mar 6 is 5. */
export function monthsBetween(start: string, today: string): number {
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ty, tm, td] = today.split('-').map(Number);
  return (ty - sy) * 12 + (tm - sm) - (td < sd ? 1 : 0);
}

export function ageOf(startedOn: string, today: string): Age {
  const months = monthsBetween(startedOn, today);
  return months >= 12 ? 'year' : months >= 6 ? 'halfYear' : 'young';
}

export type HomeTab = 'mine' | 'study' | 'accompanying';

/**
 * The home page's tabs, in order: My circles for someone who tutors a circle, My study for everyone, Accompanying
 * for someone who may read it.
 */
export function homeTabs({ tutors, accompanies }: { tutors: boolean; accompanies: boolean }): HomeTab[] {
  return [...(tutors ? ['mine' as const] : []), 'study', ...(accompanies ? ['accompanying' as const] : [])];
}

/** The tab shown: the one asked for, if offered; else My circles, else Accompanying, else My study. */
export function tabOf(asked: unknown, tabs: HomeTab[]): HomeTab {
  if (tabs.includes(asked as HomeTab)) return asked as HomeTab;
  return tabs.includes('mine') ? 'mine' : tabs.includes('accompanying') ? 'accompanying' : 'study';
}
