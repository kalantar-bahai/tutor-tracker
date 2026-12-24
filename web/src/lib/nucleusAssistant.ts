import type { CircleCreate, CreatePlace, StudyPlaceRef } from './clusterNotebook/types';

// Links into nucleus-assistant's own steps for starting a study circle and changing its people (#40): one copy of
// that code, there. Its address comes from NUCLEUS_ASSISTANT_URL; without it neither link shows.

/** At most this many places go in a link with several. */
export const MAX_PLACES = 20;

/**
 * Whether the card shows refused and failed starts, with nucleus-assistant's words (never SRP's reason), until the
 * person dismisses them there. The owner's answer to tutor desk Q29 part 6 sets this.
 */
export const SHOW_UNDONE_CREATES = true;

/** nucleus-assistant's origin from NUCLEUS_ASSISTANT_URL: https, or http on localhost. Null when unset or not one. */
export function nucleusAssistantOrigin(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && local)) return null;
  return url.origin;
}

/** This app's origin, from the request's headers: http only on localhost. Null without a host. */
export function requestOrigin(headers: { get(name: string): string | null }): string | null {
  const host = headers.get('x-forwarded-host') ?? headers.get('host');
  if (!host || !/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return null;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  const proto = local && headers.get('x-forwarded-proto') !== 'https' ? 'http' : 'https';
  return `${proto}://${host}`;
}

/** The params nucleus-assistant sends back, which are never part of the page to come back to. */
const RETURN_PARAMS = ['activity', 'change'];

/** The page to come back to: `path` with `query`, without the params nucleus-assistant sends back. */
export function returnTo(origin: string, path: string, query: Record<string, string | string[] | undefined> = {}): string {
  const url = new URL(path, origin);
  for (const [name, value] of Object.entries(query)) {
    if (RETURN_PARAMS.includes(name) || value === undefined) continue;
    for (const v of Array.isArray(value) ? value : [value]) url.searchParams.append(name, v);
  }
  return url.toString();
}

const placeParam = (p: StudyPlaceRef) => (p.kind === 'locality' ? 'place' : 'nucleus');

/**
 * "+ Add" on a card of circles: nucleus-assistant's new study circle. With one place it opens there; with several
 * the person picks, the card's own places first. Null with no place to start one in.
 */
export function createLink(na: string, places: CreatePlace[], cardPlaceIds: string[], back: string): string | null {
  if (places.length === 0) return null;
  const url = new URL('/', na);
  if (places.length === 1) url.searchParams.set(placeParam(places[0]), places[0].id);
  url.searchParams.set('activities', 'sc');
  url.searchParams.set('new', '1');
  if (places.length > 1) {
    const onCard = new Set(cardPlaceIds);
    const ordered = [...places.filter(p => onCard.has(p.id)), ...places.filter(p => !onCard.has(p.id))];
    url.searchParams.set('places', ordered.slice(0, MAX_PLACES).map(p => p.id).join(','));
  }
  url.searchParams.set('returnTo', back);
  return url.toString();
}

/**
 * "+ Add" on "Who is participating now": the circle on nucleus-assistant, where people are added and taken off. Null
 * when the caller may not change who is in it, or without nucleus-assistant's address.
 */
export function peopleLink(links: { na: string; back: string } | null, circle: { id: string; place: StudyPlaceRef; canChangePeople: boolean }): string | null {
  if (!links || !circle.canChangePeople) return null;
  const { na, back } = links;
  const url = new URL('/', na);
  url.searchParams.set(placeParam(circle.place), circle.place.id);
  url.searchParams.set('activities', 'sc');
  url.searchParams.set('activity', circle.id);
  url.searchParams.set('returnTo', back);
  return url.toString();
}

/** What nucleus-assistant sent back: a circle made (open it), or a start waiting for SRP or cancelled (stay). */
export function cameBackWith(query: { activity?: string | string[] }): string | null {
  const id = Array.isArray(query.activity) ? query.activity[0] : query.activity;
  return id?.trim() ? id : null;
}

/** A start as a card shows it; a refused or failed one links to nucleus-assistant, where it is dismissed. */
export type ShownCreate = CircleCreate & { href: string | null };

/**
 * The starts a card shows: waiting ones, and refused or failed ones while SHOW_UNDONE_CREATES is on. Those stay until
 * dismissed on nucleus-assistant, so each links to its study circles at that place, coming back to `links.back`.
 */
export function shownCreates(creates: CircleCreate[], links: { na: string; back: string } | null, showUndone = SHOW_UNDONE_CREATES): ShownCreate[] {
  return creates
    .filter(c => c.status === 'waiting' || (showUndone && (c.status === 'refused' || c.status === 'failed')))
    .map(c => ({ ...c, href: c.status !== 'waiting' && links && c.place ? placeLink(links, c.place) : null }));
}

/** nucleus-assistant's study circles at a nucleus or locality. */
function placeLink({ na, back }: { na: string; back: string }, place: StudyPlaceRef): string {
  const url = new URL('/', na);
  url.searchParams.set(placeParam(place), place.id);
  url.searchParams.set('activities', 'sc');
  url.searchParams.set('returnTo', back);
  return url.toString();
}
