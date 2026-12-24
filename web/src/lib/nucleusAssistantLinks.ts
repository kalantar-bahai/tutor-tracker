import 'server-only';
import { headers } from 'next/headers';
import { nucleusAssistantOrigin, requestOrigin, returnTo } from './nucleusAssistant';

/**
 * nucleus-assistant's origin (NUCLEUS_ASSISTANT_URL), and this page as the place to come back to (`path` with
 * `query`, on the request's origin). Null without either: then no link into nucleus-assistant shows.
 */
export async function nucleusAssistantFor(path: string, query: Record<string, string | string[] | undefined> = {}) {
  const na = nucleusAssistantOrigin(process.env.NUCLEUS_ASSISTANT_URL);
  if (!na) return null;
  const origin = requestOrigin(await headers());
  return origin ? { na, back: returnTo(origin, path, query) } : null;
}
