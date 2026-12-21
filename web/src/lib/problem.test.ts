import { expect, test, vi } from 'vitest';

vi.mock('@clerk/nextjs/server', () => ({ auth: vi.fn() }));

import { ClusterNotebookCodedError, ClusterNotebookForbiddenError, NotFoundError } from './clusterNotebook';
import { problemOf } from './problem';

const coded = (code: string) => new ClusterNotebookCodedError('m', code, 'm');

test.each([
  ['STALE', 'stale'], ['NOT_ON_ROSTER', 'notOnRoster'], ['BAD_DATE', 'badDate'], ['CIRCLE_COMPLETED', 'circleCompleted'],
  ['NOTHING_RECORDED', 'nothingRecorded'], ['SECTION_NOT_IN_BOOK', 'sectionsChanged'], ['SECTIONS_NOT_SET_UP', 'sectionsChanged'],
  ['NOTE_EMPTY', 'noteEmpty'], ['NOTE_TOO_LONG', 'noteTooLong'], ['ALREADY_SAVED', 'noteAlreadySaved'], ['NOT_FOUND', 'notFound'],
  ['BAD_INPUT', 'failed'], ['SOMETHING_NEW', 'failed'],
])('%s is %s', (code, problem) => expect(problemOf(coded(code))).toBe(problem));

test('others', () => {
  expect([problemOf(new ClusterNotebookForbiddenError()), problemOf(new NotFoundError()), problemOf(new Error())]).toEqual(['forbidden', 'notFound', 'failed']);
});
