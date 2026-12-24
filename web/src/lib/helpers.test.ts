import { describe, expect, test } from 'vitest';
import { firstUnit, offeredUnits, people, toggled } from './gatheringForm';
import { deleteInput, gatheringInput, isDate, noteInput } from './inputs';
import { nameMatches } from './search';
import { byUnit, ranges, unitsOf } from './sections';

const at = (unitNumber: number, number: number, retired = false) => ({ id: `${unitNumber}-${number}`, unitNumber, unitTitle: null, number, retired });

describe('sections as text', () => {
  test.each([[[], ''], [[4], '4'], [[6, 4, 5], '4–6'], [[1, 2, 3, 5, 7, 8], '1–3, 5, 7–8'], [[2, 2], '2']])('%j is "%s"', (numbers, text) => {
    expect(ranges(numbers)).toBe(text);
  });
  test('grouped by unit, in order', () => {
    expect(byUnit([at(3, 1), at(2, 4), at(2, 5)])).toEqual([{ unit: 2, count: 2, ranges: '4–5' }, { unit: 3, count: 1, ranges: '1' }]);
  });
});

test('names match by every word, ignoring case and accents', () => {
  expect(nameMatches('José Example', 'exam jose')).toBe(true);
  expect(nameMatches('José Example', '')).toBe(true);
  expect(nameMatches('José Example', 'jose sample')).toBe(false);
});

describe('the gathering form', () => {
  const ana = { attendeeKey: 'ka', individualId: 'a', displayName: 'Ana Example', role: 'participant' as const, inSrp: true, possibleMatch: false };
  const ben = { attendeeKey: 'kb', individualId: null, displayName: 'Ben Sample', role: 'participant' as const, inSrp: true, possibleMatch: false };
  test('keeps someone who came whose key is not on the roster now', () => {
    expect(people([ana], [ana, ben])).toEqual([{ ...ana, offRoster: false }, { ...ben, offRoster: true }]);
  });
  test('two people with the same name are told apart by their keys', () => {
    const other = { ...ana, attendeeKey: 'ka2', individualId: null };
    expect(people([ana, other], [other]).map(p => p.offRoster)).toEqual([false, false]);
  });
  test('sections come grouped by unit, in order', () => {
    expect(unitsOf([at(2, 2), at(1, 1), at(2, 1)]).map(u => [u.number, u.sections.map(s => s.number)])).toEqual([[1, [1]], [2, [1, 2]]]);
  });
  test('retired sections are offered only where a gathering already has them', () => {
    const circleSections = [at(1, 1), at(1, 2, true), at(1, 3)];
    const ids = (units: ReturnType<typeof offeredUnits>) => units.flatMap(u => u.sections.map(s => s.id));
    expect(ids(offeredUnits(circleSections, []))).toEqual(['1-1', '1-3']);
    expect(ids(offeredUnits(circleSections, [at(1, 2, true)]))).toEqual(['1-1', '1-2', '1-3']);
    // One the circle doesn't cover any more (its unit changed) stays on the gathering that has it.
    expect(ids(offeredUnits(circleSections, [at(2, 5)]))).toEqual(['1-1', '1-3', '2-5']);
  });
  test('opens on the unit being studied', () => {
    const units = unitsOf([at(1, 1), at(2, 1), at(3, 1)]);
    expect(firstUnit(units, ['3-1'], ['1-1'])?.number).toBe(3);
    expect(firstUnit(units, [], ['1-1'])?.number).toBe(2);
    expect(firstUnit(units, [], ['1-1', '2-1', '3-1'])?.number).toBe(3);
    expect(firstUnit([], [], [])).toBeUndefined();
  });
  test('toggles', () => expect([toggled(['a'], 'a'), toggled(['a'], 'b')]).toEqual([[], ['a', 'b']]));
});

describe('what a save accepts', () => {
  const gathering = { id: null, version: null, circleId: 'c', date: '2026-12-15', attendeeKeys: ['a'], sectionIds: [], note: ' hi ', clientKey: 'k' };
  test('a gathering, also without sections', () => expect(gatheringInput(gathering)).toEqual({ ...gathering, note: 'hi' }));
  test.each([
    ['no one came', { attendeeKeys: [] }], ['a day that does not exist', { date: '2026-02-30' }], ['no date', { date: '' }],
    ['ids that are not text', { sectionIds: [1] }], ['an edit without its version', { id: 'g' }], ['a version that is not a number', { id: 'g', version: '3' }], ['no key', { clientKey: '' }],
  ])('refuses %s', (_, change) => expect(gatheringInput({ ...gathering, ...change })).toBeNull());
  test('an edit with its version', () => expect(gatheringInput({ ...gathering, id: 'g', version: 3 })).toEqual({ ...gathering, id: 'g', version: 3, note: 'hi' }));
  test('refuses what is not an object', () => expect([gatheringInput(null), gatheringInput('x'), noteInput(undefined)]).toEqual([null, null, null]));
  test('a note needs words', () => {
    const note = { individualId: 'a', sectionId: null, circleId: null, text: ' Good ', clientKey: 'k' };
    expect(noteInput(note)).toEqual({ ...note, text: 'Good' });
    expect(noteInput({ ...note, text: '  ' })).toBeNull();
  });
  test('dates', () => expect([isDate('2028-02-29'), isDate('2026-02-29'), isDate('15 Dec')]).toEqual([true, false, false]));
});

test('a delete needs an id and a version', () => {
  expect([deleteInput({ id: 'g', version: 2 }), deleteInput({ id: 'g' }), deleteInput({ id: '', version: 1 })]).toEqual([{ id: 'g', version: 2 }, null, null]);
});
