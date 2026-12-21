import { ClusterNotebookCodedError, ClusterNotebookForbiddenError, NotConnectedError, NotFoundError } from './clusterNotebook';

/** Why a load or a save didn't work, as a key of `problem` in the messages. */
export type Problem = 'forbidden' | 'notFound' | 'notAvailable' | 'signedOut' | 'failed';

export function problemOf(error: unknown): Problem {
  if (error instanceof ClusterNotebookForbiddenError) return 'forbidden';
  if (error instanceof NotConnectedError) return 'notAvailable';
  if (error instanceof NotFoundError) return 'notFound';
  if (error instanceof ClusterNotebookCodedError && error.code === 'NOT_FOUND') return 'notFound';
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
