import { expect, test } from 'vitest';
import { byPlace, isQuiet, tabOf, todayOf } from './accompanying';
import type { CircleOverview } from './clusterNotebook/types';

const circle = (id: string, place: string, lastGatheringOn: string | null, title = id): CircleOverview => ({
  id, title, place, lastGatheringOn, completed: false, book: null, unitNumber: null, tutors: [],
  participantCount: 0, sectionsDone: 0, sectionTotal: 0,
});

test('6 weeks or more without a gathering is quiet; no gathering at all is not', () => {
  expect(isQuiet('2026-11-11', '2026-12-23')).toBe(true); // 42 days
  expect(isQuiet('2026-11-12', '2026-12-23')).toBe(false); // 41 days
  expect(isQuiet('2026-03-01', '2026-12-23')).toBe(true);
  expect(isQuiet(null, '2026-12-23')).toBe(false);
});

test('counting days is not moved by a change of clocks', () => {
  expect(isQuiet('2026-02-20', '2026-04-03')).toBe(true); // 42 days across a DST change in many zones
});

test("today is the cluster's calendar day, not UTC's", () => {
  expect(todayOf(new Date('2026-12-24T00:30:00Z'))).toBe('2026-12-23'); // 7:30 pm in New York
  expect(todayOf(new Date('2026-12-24T05:00:00Z'))).toBe('2026-12-24'); // midnight there
  expect(todayOf(new Date('2026-07-04T03:59:00Z'))).toBe('2026-07-03'); // 11:59 pm, summer time
});

test('a gathering 6 weeks ago turns quiet at midnight in the cluster, not at 7 pm', () => {
  expect(isQuiet('2026-11-12', todayOf(new Date('2026-12-24T00:30:00Z')))).toBe(false);
  expect(isQuiet('2026-11-12', todayOf(new Date('2026-12-24T05:00:00Z')))).toBe(true);
});

test('places alphabetical; in each, open before completed, no gathering first, then oldest last gathering, ties by name', () => {
  const groups = byPlace([
    circle('a', 'Southside', '2026-12-01'),
    circle('b', 'Northside', '2026-12-15'),
    circle('c', 'Southside', null),
    circle('d', 'Southside', '2026-10-01'),
    circle('e', 'Northside', '2026-12-15', 'Aspen'),
    { ...circle('f', 'Southside', '2026-01-01'), completed: true },
  ]);
  expect(groups.map(g => [g.place, g.circles.map(c => c.id)])).toEqual([
    ['Northside', ['e', 'b']],
    ['Southside', ['c', 'd', 'a', 'f']],
  ]);
});

test('the home tab: Accompanying only for those who may read it; by default for those who tutor no circle', () => {
  expect(tabOf('accompanying', false, true)).toBe('mine');
  expect(tabOf(undefined, true, false)).toBe('mine');
  expect(tabOf(undefined, true, true)).toBe('accompanying');
  expect(tabOf('mine', true, true)).toBe('mine');
  expect(tabOf('accompanying', true, false)).toBe('accompanying');
  expect(tabOf(['accompanying'], true, false)).toBe('mine');
});
