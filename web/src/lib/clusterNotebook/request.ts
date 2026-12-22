import 'server-only';
import { auth } from '@clerk/nextjs/server';
import { madeUpData } from '../madeUpSwitch';

// Server-only client for cluster-notebook's GraphQL API, adapted from nucleus-assistant's.
// The browser never calls cluster-notebook: pages and route handlers call the typed functions in this folder.

const CLUSTER_NOTEBOOK_URL = process.env.CLUSTER_NOTEBOOK_URL || 'http://localhost:8000';

/** Well below Vercel's function limit, so a stalled request becomes the "try again" card instead of a page left loading. */
export const TIME_LIMIT_MS = 15_000;
/** Requests slower than this are logged with their timings. */
export const SLOW_MS = 2_000;

interface GraphQLResponse<T> {
  data?: T;
  errors?: { message: string; extensions?: { code?: string; [k: string]: unknown } }[];
}

/** cluster-notebook refused for permission reasons: `extensions.code === 'FORBIDDEN'` is the contract, never the message text. */
export class ClusterNotebookForbiddenError extends Error {}

/** Any other `extensions.code`: callers branch on `code`, never on the message. */
export class ClusterNotebookCodedError extends Error {
  // `message` carries a prefix for logs; `upstreamMessage` is the raw first-error text.
  constructor(message: string, public code: string, public upstreamMessage: string, public extensions: Record<string, unknown> = {}) {
    super(message);
  }
}

/** cluster-notebook didn't answer within TIME_LIMIT_MS. Shown as the "try again" problem; a save's retry reuses its clientKey. */
export class ClusterNotebookTimeoutError extends Error {}

/** The operation's name, for logs: never the variables, which may hold personal data. */
const operationOf = (query: string) => /^\s*(?:query|mutation)\s+(\w+)/.exec(query)?.[1] ?? 'anonymous';

/** Every query document the app sends, by name, so tests can check each against cluster-notebook's schema. */
export const DOCUMENTS: Record<string, string> = {};

/** Registers a query or mutation document under its operation name and returns it. */
export function gql(name: string, document: string): string {
  if (DOCUMENTS[name] !== undefined && DOCUMENTS[name] !== document) throw new Error(`Two GraphQL documents named ${name}`);
  DOCUMENTS[name] = document;
  return document;
}

/** Sends one GraphQL operation as the signed-in user (their Clerk session token as a Bearer header). */
export async function request<T>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
  // Sign-in is bypassed while made-up data is on, so nothing may reach a real cluster-notebook.
  if (madeUpData()) throw new Error('cluster-notebook is never called while made-up data is on');
  const operation = operationOf(query);
  const started = performance.now();
  const elapsed = () => Math.round(performance.now() - started);
  const { getToken } = await auth();
  const token = await getToken();
  const tokenMs = elapsed();
  if (!token) {
    console.warn('cluster-notebook request: no Clerk session token available, sending unauthenticated');
  }

  let json: GraphQLResponse<T>;
  try {
    // The limit covers the whole answer, the body's reading included.
    const res = await fetch(CLUSTER_NOTEBOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
      signal: AbortSignal.timeout(TIME_LIMIT_MS),
    });
    if (!res.ok) {
      throw new Error(`cluster-notebook request failed: ${res.status} ${res.statusText}`);
    }
    json = (await res.json()) as GraphQLResponse<T>;
  } catch (error) {
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      console.error(`cluster-notebook ${operation} timed out after ${elapsed()} ms (session token ${tokenMs} ms)`);
      throw new ClusterNotebookTimeoutError(`cluster-notebook ${operation} timed out after ${elapsed()} ms`);
    }
    console.error(`cluster-notebook ${operation} failed after ${elapsed()} ms`);
    throw error;
  }
  if (elapsed() >= SLOW_MS) {
    console.warn(`cluster-notebook ${operation} slow: ${elapsed()} ms (session token ${tokenMs} ms)`);
  }
  if (json.errors?.length) {
    if (json.errors.some(e => e.extensions?.code === 'FORBIDDEN')) {
      throw new ClusterNotebookForbiddenError('cluster-notebook denied this request (FORBIDDEN)');
    }
    const message = `cluster-notebook GraphQL error: ${json.errors.map(e => e.message).join('; ')}`;
    const code = json.errors[0]?.extensions?.code;
    if (typeof code === 'string' && code) {
      throw new ClusterNotebookCodedError(message, code, json.errors[0].message, json.errors[0].extensions ?? {});
    }
    throw new Error(message);
  }
  if (json.data === undefined) {
    throw new Error('cluster-notebook response contained neither data nor errors');
  }
  return json.data;
}
