import { describe, test, expect } from 'vitest';
import { displayName } from './index';

describe('displayName', () => {
  const me = { id: 'p1', firstName: 'Ada', familyName: 'Example', nickname: null };
  test('nickname first', () => expect(displayName({ ...me, nickname: 'Addie' })).toBe('Addie'));
  test('then first name', () => expect(displayName(me)).toBe('Ada'));
  test('then family name', () => expect(displayName({ ...me, firstName: null })).toBe('Example'));
});
