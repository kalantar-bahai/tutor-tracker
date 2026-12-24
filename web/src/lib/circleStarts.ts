import type { CircleCreate } from './clusterNotebook/types';

// Starting a study circle (#40, #42): the shared activity screens, hosted on this app's own page.

/**
 * Whether the card shows refused and failed starts (SRP didn't answer about one included), with the activity screens'
 * words (never SRP's reason), until the person dismisses them. The owner's answer to tutor desk Q29 part 6 sets this.
 */
export const SHOW_UNDONE_CREATES = true;

/** "+ Add" on a card of circles: the new study circle page, coming back to the card's tab. */
export const newCircleHref = (tab: string | undefined) => (tab === 'accompanying' ? '/circles/new?tab=accompanying' : '/circles/new');

/** Where the new study circle page goes back to: the tab it was opened from. */
export const newCircleBack = (tab: string | string[] | undefined) => (tab === 'accompanying' ? '/?tab=accompanying' : '/');

/** The starts a card shows: waiting ones, and refused or failed ones (each with Dismiss) while SHOW_UNDONE_CREATES is on. */
export const shownCreates = (creates: CircleCreate[], showUndone = SHOW_UNDONE_CREATES) =>
  creates.filter(c => c.status === 'waiting' || showUndone);

/** "+ Add" on "Who is participating now": the circle's people page, keeping where the circle was opened from. */
export const circlePeopleHref = (circleId: string, from: string | string[] | undefined) =>
  `/circles/${encodeURIComponent(circleId)}/people${from === 'accompanying' ? '?from=accompanying' : ''}`;

/** Where the people page goes back to: the circle, as it was opened. */
export const circlePeopleBack = (circleId: string, from: string | string[] | undefined) =>
  `/circles/${encodeURIComponent(circleId)}${from === 'accompanying' ? '?from=accompanying' : ''}`;

/** Where a circle's own page goes back to. */
export const circleBack = (from: string | string[] | undefined) => (from === 'accompanying' ? '/?tab=accompanying' : '/');
