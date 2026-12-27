import { expect, test } from 'vitest';
import { ageOf, ALL_BOOKS, bookOptions, byPlace, filterCircles, monthsBetween, NO_BOOK, homeTabs, placeMatches, tabOf, todayOf } from './accompanying';
import type { BookRef, CircleOverview } from './clusterNotebook/types';

const book = (n: number, key = String(n)): BookRef => ({ key, number: n, title: `Title ${key}` });
const circle = (id: string, more: Partial<CircleOverview> = {}): CircleOverview => ({
  id, title: id, place: 'Northside', placeId: 'north', startedOn: null, lastGatheringOn: null, completed: false, suspended: false,
  book: book(1), unitNumber: null, tutors: [], participantCount: 0, sectionsDone: 0, sectionTotal: 0, ...more,
});

test("today is the cluster's calendar day, not UTC's", () => {
  expect(todayOf(new Date('2026-12-24T00:30:00Z'))).toBe('2026-12-23'); // 7:30 pm in New York
  expect(todayOf(new Date('2026-12-24T05:00:00Z'))).toBe('2026-12-24'); // midnight there
  expect(todayOf(new Date('2026-07-04T03:59:00Z'))).toBe('2026-07-03'); // 11:59 pm, summer time
});

test('months are whole calendar months', () => {
  expect(monthsBetween('2026-09-07', '2027-03-07')).toBe(6);
  expect(monthsBetween('2026-09-07', '2027-03-06')).toBe(5);
  expect(monthsBetween('2025-12-23', '2026-12-23')).toBe(12);
  expect(monthsBetween('2025-12-24', '2026-12-23')).toBe(11);
});

test('age: under 6 months, from 6 months, from a year', () => {
  expect(ageOf('2026-06-24', '2026-12-23')).toBe('young');
  expect(ageOf('2026-06-23', '2026-12-23')).toBe('halfYear');
  expect(ageOf('2025-12-24', '2026-12-23')).toBe('halfYear');
  expect(ageOf('2025-12-23', '2026-12-23')).toBe('year');
});

test('a circle turns a year old at midnight in the cluster, not at 7 pm', () => {
  expect(ageOf('2025-12-24', todayOf(new Date('2026-12-24T00:30:00Z')))).toBe('halfYear');
  expect(ageOf('2025-12-24', todayOf(new Date('2026-12-24T05:00:00Z')))).toBe('year');
});

test('filters: status, an exact place (not its neighborhoods), and a book, or one matching none', () => {
  const circles = [
    circle('a'), circle('b', { completed: true }), circle('c', { place: 'Brookside', placeId: 'brook' }),
    circle('d', { book: book(2) }), circle('e', { book: null }),
  ];
  const ids = (f: Parameters<typeof filterCircles>[1]) => filterCircles(circles, f).map(c => c.id);
  expect(ids({ status: 'active', placeId: null, book: ALL_BOOKS })).toEqual(['a', 'c', 'd', 'e']);
  expect(ids({ status: 'completed', placeId: null, book: ALL_BOOKS })).toEqual(['b']);
  expect(ids({ status: 'all', placeId: 'north', book: ALL_BOOKS })).toEqual(['a', 'b', 'd', 'e']);
  expect(ids({ status: 'active', placeId: null, book: '2' })).toEqual(['d']);
  expect(ids({ status: 'active', placeId: null, book: NO_BOOK })).toEqual(['e']);
});

test('place matches: the places circles are grouped under, by every word typed, with their counts', () => {
  const circles = [circle('a'), circle('b'), circle('c', { place: 'Southside', placeId: 'south' }), circle('d', { place: 'Hilltop', placeId: 'hill' })];
  expect(placeMatches(circles, 'side')).toEqual([{ id: 'north', name: 'Northside', count: 2 }, { id: 'south', name: 'Southside', count: 1 }]);
  expect(placeMatches(circles, 'HILL')).toEqual([{ id: 'hill', name: 'Hilltop', count: 1 }]);
  expect(placeMatches(circles, '  ')).toEqual([]);
});

test('book menu: books among the circles in book order, then none; the book chosen stays listed', () => {
  const shown = [circle('a', { book: book(3) }), circle('b', { book: null }), circle('c', { book: book(1) }), circle('d', { book: book(3, '3-BR1') })];
  expect(bookOptions(shown, ALL_BOOKS, shown).map(o => o.value)).toEqual(['1', '3', '3-BR1', NO_BOOK]);
  const all = [...shown, circle('e', { book: book(7) })];
  expect(bookOptions(shown, '7', all).map(o => o.value)).toEqual(['1', '3', '3-BR1', '7', NO_BOOK]);
});

test('places alphabetical; in each, the oldest start first, no start date last, ties by name', () => {
  const groups = byPlace([
    circle('a', { place: 'Southside', placeId: 'south', startedOn: '2026-01-01' }),
    circle('b', { startedOn: null }),
    circle('c', { startedOn: '2025-05-01' }),
    circle('d', { startedOn: '2026-02-01' }),
    circle('e', { startedOn: '2025-05-01', title: 'Aspen' }),
  ]);
  expect(groups.map(g => [g.place, g.circles.map(c => c.id)])).toEqual([
    ['Northside', ['e', 'c', 'd', 'b']],
    ['Southside', ['a']],
  ]);
});

test('the home tabs: My circles for a tutor, My study for all, Accompanying for those who may read it', () => {
  expect(homeTabs({ tutors: true, accompanies: true })).toEqual(['mine', 'study', 'accompanying']);
  expect(homeTabs({ tutors: true, accompanies: false })).toEqual(['mine', 'study']);
  expect(homeTabs({ tutors: false, accompanies: true })).toEqual(['study', 'accompanying']);
  expect(homeTabs({ tutors: false, accompanies: false })).toEqual(['study']);
});

test('the tab shown: the one asked for if offered; else My circles, else Accompanying, else My study', () => {
  const all = homeTabs({ tutors: true, accompanies: true });
  expect(tabOf(undefined, all)).toBe('mine');
  expect(tabOf('study', all)).toBe('study');
  expect(tabOf('accompanying', all)).toBe('accompanying');
  expect(tabOf(['accompanying'], all)).toBe('mine');
  expect(tabOf('accompanying', homeTabs({ tutors: true, accompanies: false }))).toBe('mine');
  expect(tabOf(undefined, homeTabs({ tutors: false, accompanies: true }))).toBe('accompanying');
  expect(tabOf('mine', homeTabs({ tutors: false, accompanies: true }))).toBe('accompanying');
  expect(tabOf('mine', homeTabs({ tutors: false, accompanies: false }))).toBe('study');
});
