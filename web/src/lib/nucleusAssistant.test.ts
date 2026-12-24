import { describe, expect, test } from 'vitest';
import type { CircleCreate, CreatePlace } from './clusterNotebook/types';
import {
  cameBackWith, createLink, MAX_PLACES, nucleusAssistantOrigin, peopleLink, requestOrigin, returnTo, shownCreates,
} from './nucleusAssistant';

const NA = 'https://na.example.org';
const BACK = 'https://tt.example.org/?tab=accompanying';
const place = (id: string, kind: CreatePlace['kind'] = 'nucleus'): CreatePlace => ({ id, name: id.toUpperCase(), kind });
const params = (link: string | null) => Object.fromEntries(new URL(link!).searchParams);
const headers = (h: Record<string, string>) => ({ get: (name: string) => h[name] ?? null });

describe('nucleus-assistant links', () => {
  test('its address is an https origin, or http on localhost; anything else gives none', () => {
    expect(nucleusAssistantOrigin('https://na.example.org/some/path')).toBe(NA);
    expect(nucleusAssistantOrigin('http://localhost:3000')).toBe('http://localhost:3000');
    for (const bad of [undefined, '', '  ', 'na.example.org', 'http://na.example.org', 'javascript:alert(1)']) {
      expect(nucleusAssistantOrigin(bad)).toBeNull();
    }
  });

  test('this app\'s origin comes from the request: https, except http on localhost', () => {
    expect(requestOrigin(headers({ host: 'tt.example.org', 'x-forwarded-proto': 'https' }))).toBe('https://tt.example.org');
    expect(requestOrigin(headers({ host: 'tt.example.org' }))).toBe('https://tt.example.org');
    expect(requestOrigin(headers({ host: 'tt.example.org', 'x-forwarded-proto': 'http' }))).toBe('https://tt.example.org');
    expect(requestOrigin(headers({ 'x-forwarded-host': 'tt.example.org', host: 'internal:80' }))).toBe('https://tt.example.org');
    expect(requestOrigin(headers({ host: 'localhost:3000' }))).toBe('http://localhost:3000');
    expect(requestOrigin(headers({}))).toBeNull();
    expect(requestOrigin(headers({ host: 'evil.example/path' }))).toBeNull();
  });

  test('returnTo is the page with its query, without what nucleus-assistant sends back', () => {
    expect(returnTo('https://tt.example.org', '/', { tab: 'accompanying', activity: 'a1', change: 'c1' })).toBe(BACK);
    expect(returnTo('https://tt.example.org', '/', { tab: undefined })).toBe('https://tt.example.org/');
    expect(returnTo('https://tt.example.org', '/circles/c%201', { from: 'accompanying' })).toBe('https://tt.example.org/circles/c%201?from=accompanying');
  });

  test('"+ Add" for a new circle: none without a place to start one', () => {
    expect(createLink(NA, [], ['n1'], BACK)).toBeNull();
  });

  test('with one place it opens there: a nucleus, or a locality', () => {
    expect(params(createLink(NA, [place('n1')], [], BACK))).toEqual({ nucleus: 'n1', activities: 'sc', new: '1', returnTo: BACK });
    expect(params(createLink(NA, [place('l1', 'locality')], [], BACK))).toEqual({ place: 'l1', activities: 'sc', new: '1', returnTo: BACK });
    expect(createLink(NA, [place('n1')], [], BACK)!.startsWith(`${NA}/?`)).toBe(true);
  });

  test('with several the card\'s own places come first, at most 20 in all', () => {
    const many = Array.from({ length: 25 }, (_, i) => place(`p${i}`, i % 2 ? 'locality' : 'nucleus'));
    const p = params(createLink(NA, many, ['p22', 'p3', 'elsewhere'], BACK));
    expect(p).toMatchObject({ activities: 'sc', new: '1', returnTo: BACK });
    expect(p.nucleus).toBeUndefined();
    const ids = p.places.split(',');
    expect(ids).toHaveLength(MAX_PLACES);
    expect(ids.slice(0, 3)).toEqual(['p3', 'p22', 'p0']);
  });

  test('changing people: only for whoever may, at the circle\'s nucleus or locality', () => {
    const links = { na: NA, back: 'https://tt.example.org/circles/c1' };
    const circle = { id: 'c1', place: { id: 'n1', kind: 'nucleus' as const }, canChangePeople: true };
    expect(params(peopleLink(links, circle))).toEqual({ nucleus: 'n1', activities: 'sc', activity: 'c1', returnTo: links.back });
    expect(params(peopleLink(links, { ...circle, place: { id: 'l1', kind: 'locality' } }))).toMatchObject({ place: 'l1', activity: 'c1' });
    expect(peopleLink(links, { ...circle, canChangePeople: false })).toBeNull();
    expect(peopleLink(null, circle)).toBeNull();
  });

  test('coming back: a circle made opens; a start waiting, or cancelled, stays', () => {
    expect(cameBackWith({ activity: 'a1' })).toBe('a1');
    expect(cameBackWith({ activity: ['a1', 'a2'] })).toBe('a1');
    expect(cameBackWith({})).toBeNull();
    expect(cameBackWith({ activity: ' ' })).toBeNull();
  });

  test('the card shows waiting starts, and refused or failed ones only while the switch is on', () => {
    const create = (id: string, status: CircleCreate['status'], place: CircleCreate['place'] = { id: 'n1', kind: 'nucleus' }): CircleCreate =>
      ({ id, status, summary: 'Start', book: 'Book 1', startDate: null, participantCount: 0, tutorFirstNames: [], place });
    const creates = [create('w', 'waiting'), create('r', 'refused'), create('f', 'failed', { id: 'l1', kind: 'locality' }), create('x', 'failed', null)];
    const links = { na: NA, back: BACK };
    const shown = shownCreates(creates, links, true);
    expect(shown.map(c => c.id)).toEqual(['w', 'r', 'f', 'x']);
    expect(shownCreates(creates, links, false).map(c => c.id)).toEqual(['w']);
    // Undone ones open nucleus-assistant at their place, where they are dismissed; a waiting one opens nothing.
    expect(shown[0].href).toBeNull();
    expect(params(shown[1].href)).toEqual({ nucleus: 'n1', activities: 'sc', returnTo: BACK });
    expect(params(shown[2].href)).toEqual({ place: 'l1', activities: 'sc', returnTo: BACK });
    expect(shown[3].href).toBeNull();
    expect(shownCreates(creates, null, true)[1].href).toBeNull();
  });
});
