import { ClusterNotebookCodedError, ClusterNotebookForbiddenError, NotFoundError } from './clusterNotebook';

/** Why a load or a save didn't work, as a key of `problem` in the messages. */
export type Problem =
  | 'forbidden' | 'notFound' | 'signedOut' | 'failed'
  | 'stale' | 'notOnRoster' | 'badDate' | 'circleCompleted' | 'nothingRecorded' | 'sectionsChanged'
  | 'noteEmpty' | 'noteTooLong' | 'noteAlreadySaved' | 'noPage'
  | 'badStartDate' | 'unknownBook' | 'personDetailsMissing' | 'alreadyOn' | 'notOn' | 'changePending' | 'alreadySending'
  | 'circleEnded' | 'badEndDate' | 'notYetAvailable' | 'notInSrpYet' | 'personNotInSrp' | 'partOfMerge' | 'alreadyAsked' | 'beingDeleted'
  | `edit.${EditRefusal}`;

/**
 * cluster-notebook's refusals of a circle's edits (#130, cn #764), each in activity-ui's ACTIVITY_EDIT_REFUSALS words
 * under `problem.edit` in the messages (a test keeps them the same), as nucleus-assistant says them.
 */
export const EDIT_REFUSALS = [
  'PERSON_NOT_IN_SRP', 'ALREADY_ON_ACTIVITY', 'NOT_ON_ACTIVITY', 'NOT_ON_ITEM', 'NO_SUCH_ITEM', 'NO_CHANGE', 'CHANGE_PENDING', 'ACTIVITY_NOT_COMPLETED', 'NO_CURRENT_MARK',
  'START_AFTER_ITEM', 'END_BEFORE_ITEM', 'BAD_DATE', 'NOT_YET_AVAILABLE', 'SC_TUTOR_CURRENT_HELD',
] as const;
export type EditRefusal = (typeof EDIT_REFUSALS)[number];

// cluster-notebook's refusal codes; nothing was written for any of them.
const CODES: Record<string, Problem> = {
  NOT_FOUND: 'notFound',
  STALE: 'stale',
  NOT_ON_ROSTER: 'notOnRoster',
  BAD_DATE: 'badDate',
  CIRCLE_COMPLETED: 'circleCompleted',
  NOTHING_RECORDED: 'nothingRecorded',
  SECTION_NOT_IN_BOOK: 'sectionsChanged',
  SECTIONS_NOT_SET_UP: 'sectionsChanged',
  NOTE_EMPTY: 'noteEmpty',
  NOTE_TOO_LONG: 'noteTooLong',
  // A gathering's is settled in api.ts, so only a note's arrives here.
  ALREADY_SAVED: 'noteAlreadySaved',
  // A start that is no longer refused or failed: something changed it since the page was read.
  NOT_FINISHED: 'stale',
};

export function problemOf(error: unknown): Problem {
  if (error instanceof ClusterNotebookForbiddenError) return 'forbidden';
  if (error instanceof NotFoundError) return 'notFound';
  if (error instanceof ClusterNotebookCodedError) return CODES[error.code] ?? 'failed';
  return 'failed';
}

export type Loaded<T> = { data: T; problem?: undefined } | { data?: undefined; problem: Problem };

/** Runs a load; a failure is logged and returned for the page to show. */
export async function load<T>(what: string, read: () => Promise<T>): Promise<Loaded<T>> {
  try {
    return { data: await read() };
  } catch (error) {
    const problem = problemOf(error);
    if (problem === 'failed') console.error(`${what} failed`, error);
    return { problem };
  }
}
