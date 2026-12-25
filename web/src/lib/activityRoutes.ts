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

/**
 * A save from the person form, answered as activity-ui's saveAnswerError reads it: { details } once made; a refusal
 * with cluster-notebook's words, code and index (the editor marks the field the code names); a failure with no code,
 * so the form says it couldn't confirm. Logged by route and code only.
 */
export async function answerSave<T>(what: string, run: () => Promise<T>): Promise<Response> {
  if (!(await isSignedIn())) return refusal('signedOut');
  try {
    return Response.json({ details: await run() });
  } catch (error) {
    const problem = problemOf(error);
    if (error instanceof ClusterNotebookCodedError && problem === 'failed') {
      console.warn(`${what} refused (${error.code})`);
      const index = error.extensions.index;
      return Response.json({ error: error.upstreamMessage, code: error.code, ...(typeof index === 'number' ? { index } : {}) }, { status: 422 });
    }
    // Not this caller's to do, or no answer: the app's own words, or (a failure) "couldn't confirm".
    if (problem === 'failed') console.error(`${what} failed: ${error instanceof Error ? error.name : 'unknown error'}`);
    return refusal(problem);
  }
}

/**
 * The app's own origins for this request: the URL it was asked at, and the host it was forwarded for (http only on
 * localhost). A browser sets Origin itself, so a page elsewhere can't claim one of these.
 */
function ownOrigins(request: Request): string[] {
  const origins = [new URL(request.url).origin];
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (host && /^[a-z0-9.-]+(:\d+)?$/i.test(host)) {
    const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
    origins.push(`${local && request.headers.get('x-forwarded-proto') !== 'https' ? 'http' : 'https'}://${host}`);
  }
  return origins;
}

/**
 * Every POST route asks this first. Clerk's session cookie is SameSite=Lax, and every subdomain of the app's domain is
 * the same site, so a form posted from one of them would carry it. A POST is taken only as JSON from this app's own
 * pages: Content-Type application/json (which a plain form can't send) and Origin one of ours. Else 403, unsent.
 */
export function crossSite(request: Request): Response | null {
  const type = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  const origin = request.headers.get('origin');
  if (type === 'application/json' && origin && ownOrigins(request).includes(origin)) return null;
  console.warn('activity route: a POST refused, not JSON from this app\'s own origin');
  return refusal('forbidden');
}

/** Text from a query string or a body: trimmed, non-empty and at most `max` characters, else null. */
export function shortText(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.trim();
  return text && text.length <= max ? text : null;
}
