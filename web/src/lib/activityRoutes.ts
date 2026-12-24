import 'server-only';
import { ClusterNotebookCodedError } from './clusterNotebook';
import { problemOf, type Problem } from './problem';
import { isSignedIn } from './session';

// The activity screens' server routes (#42): each calls cluster-notebook as the signed-in person, which decides who may
// do what. Nothing here checks permissions. A refusal comes back as { problem }, a key of `problem` in the messages.

const STATUS: Partial<Record<Problem, number>> = { signedOut: 401, forbidden: 403, notFound: 404, failed: 502 };

export const refusal = (problem: Problem) => Response.json({ problem }, { status: STATUS[problem] ?? 422 });

/** A request no screen sends: refused before cluster-notebook is asked. */
export const badRequest = () => Response.json({ problem: 'failed' satisfies Problem }, { status: 400 });

/**
 * Runs one call for a route and answers with its result as JSON. `codes` reads cluster-notebook's refusal codes for
 * this call before the app-wide ones. A failure is logged by route and code only: never the input or the answer.
 */
export async function answer<T>(what: string, run: () => Promise<T>, codes: Record<string, Problem> = {}): Promise<Response> {
  if (!(await isSignedIn())) return refusal('signedOut');
  try {
    return Response.json(await run());
  } catch (error) {
    const coded = error instanceof ClusterNotebookCodedError ? codes[error.code] : undefined;
    const problem = coded ?? problemOf(error);
    if (problem === 'failed') {
      const code = error instanceof ClusterNotebookCodedError ? ` (${error.code})` : '';
      console.error(`${what} failed: ${error instanceof Error ? error.name : 'unknown error'}${code}`);
    }
    return refusal(problem);
  }
}

/** Text from a query string or a body: trimmed, non-empty and at most `max` characters, else null. */
export function shortText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && text.length <= max ? text : null;
}
