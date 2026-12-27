import { describe, expect, test } from 'vitest';
import { MINE, openedFrom, studyLinks } from './studyLinks';

describe('the circle a section page was opened from (#113)', () => {
  test('a row links with ?activity=', () => {
    expect(studyLinks(MINE).section('s1', 'c 1')).toBe('/study/sections/s1?activity=c%201');
    expect(studyLinks({ kind: 'person', id: 'p' }).section('s1', 'c')).toBe('/people/p/sections/s1?activity=c');
    expect(studyLinks(MINE).section('s1')).toBe('/study/sections/s1');
  });

  test('read from ?activity=, or ?circle= in an older link; else none', () => {
    expect(openedFrom({ activity: 'a' })).toBe('a');
    expect(openedFrom({ circle: 'c' })).toBe('c');
    expect(openedFrom({ activity: 'a', circle: 'c' })).toBe('a');
    expect(openedFrom({ activity: ['a', 'b'] })).toBeUndefined();
    expect(openedFrom({ activity: '' })).toBeUndefined();
    expect(openedFrom({})).toBeUndefined();
  });
});
