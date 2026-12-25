import { placeOf, SaveError, saveAnswerError, type ActivityChangeBody, type ActivityClient, type PersonDetails, type StudyPlace } from '@kalantar-bahai/activity-ui';
import type { FoundPerson } from './clusterNotebook/types';
import type { Problem } from './problem';

// The activity screens' server calls (#42), through this app's own routes under /api/activity. cluster-notebook
// decides who may do what; a refusal arrives as a problem key, shown in this app's words.

/** People shown per search; one more is asked for, to know there are others. */
export const SHOWN = 20;

type Answer<T> = { data: T; problem?: undefined } | { data?: undefined; problem: Problem };

async function call<T>(url: string, init?: RequestInit): Promise<Answer<T>> {
  try {
    const res = await fetch(url, { cache: 'no-store', ...init });
    const json = await res.json().catch(() => null) as (T & { problem?: Problem }) | null;
    if (res.ok && json) return { data: json };
    return { problem: json?.problem ?? 'failed' };
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    return { problem: 'failed' };
  }
}

/** What this app doesn't offer: the person editor's calls for someone already made (Edit details, Move, roles). */
const notHere = () => Promise.reject(new Error('Not available in Tutor Tracker.'));

/**
 * Add person's Save, as the person form reads it (saveAnswerError): 'offline' when nothing was sent, 'unconfirmed'
 * when no answer came back, 'refused' with cluster-notebook's words.
 */
async function createPerson(cluster: string, patch: unknown, place: string | null, say: (problem: Problem) => string): Promise<PersonDetails> {
  // A tutor's place comes as a locality value (a Location.id); anything else is no place a tutor may give.
  const moveTo = placeOf(place).moveToLocation ?? null;
  let res: Response;
  try {
    res = await fetch('/api/activity/people', {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cluster, patch, place: moveTo }),
    });
  } catch {
    throw new SaveError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'unconfirmed');
  }
  const data = await res.json().catch(() => null) as { details?: PersonDetails; error?: string; code?: string; index?: number; problem?: Problem } | null;
  const failed = saveAnswerError(res.status, data);
  if (!failed) return data!.details!;
  // A refusal of this app's own (signed out, forbidden) has no words from cluster-notebook: say it in this app's.
  if (failed.kind === 'refused' && !failed.message && data?.problem) throw new SaveError('refused', say(data.problem), failed.code);
  throw failed;
}

/** The ActivityClient the screens are given; `say` puts a problem into words. */
export function activityClient(say: (problem: Problem) => string): ActivityClient {
  return {
    studyItems: async (_owner, code) => {
      const answer = await call<{ items: Awaited<ReturnType<ActivityClient['studyItems']>> }>(`/api/activity/study-items?type=${encodeURIComponent(code)}`);
      if (answer.problem) throw new Error(say(answer.problem));
      return answer.data.items;
    },
    // A tutor's search is of the whole cluster: by the page's place (cluster-notebook takes any of their places).
    searchPeople: async (owner, query) => {
      if (!('place' in owner)) throw new Error(say('failed'));
      const answer = await findPeople(owner.place, query, SHOWN + 1);
      if (answer.problem) throw new Error(say(answer.problem));
      return { people: answer.data.people.slice(0, SHOWN), more: answer.data.people.length > SHOWN };
    },

    // Add person (#42 step 3), as a tutor makes someone: the form cluster-notebook gives them (addsAsTutor), their
    // places to choose from, and Save. "Already here?" uses searchPeople, at the page's place.
    newPersonTemplate: async cluster => {
      const answer = await call<{ details: PersonDetails }>(`/api/activity/person-template?cluster=${encodeURIComponent(cluster)}`);
      if (answer.problem) throw new Error(say(answer.problem));
      return answer.data.details;
    },
    createPerson: (cluster, patch, place) => createPerson(cluster, patch, place, say),
    circleCreatePlaces: async () => {
      const answer = await call<{ places: StudyPlace[] }>('/api/activity/create-places');
      if (answer.problem) throw new Error(say(answer.problem));
      return answer.data.places;
    },
    // Only an editor's form (not a tutor's) asks these; a tutor gets none of the neighborhood help.
    moveChoices: async () => [],
    addressNucleus: async () => null,
    localities: async () => [],
    // A tutor's form has no items to fill by year: typed in, if ever.
    entryYears: async () => null,
    entryChoices: async () => null,
    // A tutor's "Already here?" is searchPeople (activity-ui's findMatches); Home's search isn't in this app.
    findPeople: async () => [],
    personDetails: async (_nucleus, personId) => ({ personId, status: 'none' }),
    saveDetails: notHere,
    writeRole: notHere,
  };
}

/** Sends one change; null once cluster-notebook has taken it, else why not. */
export async function sendChange(body: ActivityChangeBody): Promise<Problem | null> {
  const answer = await call<{ change: { id: string } }>('/api/activity/changes', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return answer.problem ?? null;
}

/** People in the cluster of `place` whose names have every word of `search`; `limit` at most. */
export function findPeople(place: string, search: string, limit: number, signal?: AbortSignal): Promise<Answer<{ people: FoundPerson[] }>> {
  const query = new URLSearchParams({ place, q: search, limit: String(limit) });
  return call(`/api/activity/people?${query}`, { signal });
}
