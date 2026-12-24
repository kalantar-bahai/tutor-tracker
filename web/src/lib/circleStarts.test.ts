import { describe, expect, test } from 'vitest';
import type { CircleCreate } from './clusterNotebook/types';
import { circleBack, circlePeopleBack, circlePeopleHref, newCircleBack, newCircleHref, shownCreates } from './circleStarts';

describe('starting a study circle', () => {
  test('"+ Add" opens the new circle page, which comes back to the tab it was opened from', () => {
    expect(newCircleHref(undefined)).toBe('/circles/new');
    expect(newCircleHref('mine')).toBe('/circles/new');
    expect(newCircleHref('accompanying')).toBe('/circles/new?tab=accompanying');
    expect(newCircleBack(undefined)).toBe('/');
    expect(newCircleBack('accompanying')).toBe('/?tab=accompanying');
    expect(newCircleBack(['accompanying'])).toBe('/');
  });

  test("a circle's people page keeps where the circle was opened from, and goes back to it", () => {
    expect(circlePeopleHref('c 1', undefined)).toBe('/circles/c%201/people');
    expect(circlePeopleHref('c', 'accompanying')).toBe('/circles/c/people?from=accompanying');
    expect(circlePeopleBack('c', undefined)).toBe('/circles/c');
    expect(circlePeopleBack('c', 'accompanying')).toBe('/circles/c?from=accompanying');
    expect(circleBack('accompanying')).toBe('/?tab=accompanying');
    expect(circleBack(undefined)).toBe('/');
  });

  test('the card shows waiting starts, and refused or failed ones only while the switch is on', () => {
    const create = (id: string, status: CircleCreate['status']): CircleCreate =>
      ({ id, status, summary: 'Start', book: 'Book 1', startDate: null, participantCount: 0, tutorFirstNames: [] });
    const creates = [create('w', 'waiting'), create('r', 'refused'), create('f', 'failed'), create('u', 'unknown')];
    expect(shownCreates(creates, true).map(c => c.id)).toEqual(['w', 'r', 'f', 'u']);
    expect(shownCreates(creates, false).map(c => c.id)).toEqual(['w']);
  });
});
