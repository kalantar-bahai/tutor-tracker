import type { ActivityChangeBody, ActivityClient } from '@kalantar-bahai/activity-ui';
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
