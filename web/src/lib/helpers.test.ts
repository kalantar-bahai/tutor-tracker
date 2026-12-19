import { describe, expect, test } from 'vitest';
import { firstUnit, people, toggled } from './gatheringForm';
import { gatheringInput, isDate, noteInput } from './inputs';
import { nameMatches } from './search';
import { byUnit, ranges } from './sections';

describe('sections as text', () => {
  test.each([[[], ''], [[4], '4'], [[6, 4, 5], '4–6'], [[1, 2, 3, 5, 7, 8], '1–3, 5, 7–8'], [[2, 2], '2']])('%j is "%s"', (numbers, text) => {
    expect(ranges(numbers)).toBe(text);
  });
  test('grouped by unit, in order', () => {
    const at = (unitNumber: number, number: number) => ({ id: `${unitNumber}-${number}`, unitNumber, number });
    expect(byUnit([at(3, 1), at(2, 4), at(2, 5)])).toEqual([{ unit: 2, count: 2, ranges: '4–5' }, { unit: 3, count: 1, ranges: '1' }]);
  });
});

test('names match by every word, ignoring case and accents', () => {
  expect(nameMatches('José Example', 'exam jose')).toBe(true);
  expect(nameMatches('José Example', '')).toBe(true);
  expect(nameMatches('José Example', 'jose sample')).toBe(false);
});

describe('the gathering form', () => {
  const ana = { id: 'a', displayName: 'Ana Example', role: 'participant' as const };
  const ben = { id: 'b', displayName: 'Ben Sample', role: 'participant' as const };
  const unit = (n: number) => ({ id: `u${n}`, number: n, title: null, sections: [{ id: `u${n}-1`, number: 1 }] });
  test('keeps someone who came but has left the roster', () => {
    expect(people([ana], [ana, ben])).toEqual([{ ...ana, left: false }, { ...ben, left: true }]);
  });
  test('opens on the unit being studied', () => {
    const units = [unit(1), unit(2), unit(3)];
    expect(firstUnit(units, ['u3-1'], ['u1-1'])?.id).toBe('u3');
    expect(firstUnit(units, [], ['u1-1'])?.id).toBe('u2');
    expect(firstUnit(units, [], ['u1-1', 'u2-1', 'u3-1'])?.id).toBe('u3');
    expect(firstUnit([], [], [])).toBeUndefined();
  });
  test('toggles', () => expect([toggled(['a'], 'a'), toggled(['a'], 'b')]).toEqual([[], ['a', 'b']]));
});

describe('what a save accepts', () => {
  const gathering = { id: null, version: null, circleId: 'c', date: '2026-12-15', attendeeIds: ['a'], sectionIds: [], note: ' hi ', clientKey: 'k' };
  test('a gathering, also without sections', () => expect(gatheringInput(gathering)).toEqual({ ...gathering, note: 'hi' }));
  test.each([
    ['no one came', { attendeeIds: [] }], ['a day that does not exist', { date: '2026-02-30' }], ['no date', { date: '' }],
    ['ids that are not text', { sectionIds: [1] }], ['an edit without its version', { id: 'g' }], ['no key', { clientKey: '' }],
  ])('refuses %s', (_, change) => expect(gatheringInput({ ...gathering, ...change })).toBeNull());
  test('refuses what is not an object', () => expect([gatheringInput(null), gatheringInput('x'), noteInput(undefined)]).toEqual([null, null, null]));
  test('a note needs words', () => {
    const note = { personId: 'a', sectionId: null, circleId: null, text: ' Good ', clientKey: 'k' };
    expect(noteInput(note)).toEqual({ ...note, text: 'Good' });
    expect(noteInput({ ...note, text: '  ' })).toBeNull();
  });
  test('dates', () => expect([isDate('2028-02-29'), isDate('2026-02-29'), isDate('15 Dec')]).toEqual([true, false, false]));
});
