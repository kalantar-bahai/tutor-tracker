import { deleteCircle } from '@/lib/clusterNotebook';
import { answer, badRequest, crossSite } from '@/lib/activityRoutes';

/** Ids are at most this long. */
const MAX_TEXT = 200;

// Deleting a study circle from its page's Danger Zone (#124, cn #762, owner's Q32): only a duplicate or one created in
// error. cluster-notebook decides whether the caller may; one SRP doesn't have is deleted at once (done), else it waits.
export async function POST(request: Request) {
  const refused = crossSite(request);
  if (refused) return refused;
  const body = await request.json().catch(() => null) as { activityId?: unknown } | null;
  const id = body?.activityId;
  if (typeof id !== 'string' || id === '' || id.length > MAX_TEXT) return badRequest();
  return answer('deleteCircle', async () => ({ change: await deleteCircle(id) }), {
    CHANGE_PENDING: 'changePending', PART_OF_MERGE: 'partOfMerge', ALREADY_ASKED: 'alreadyAsked', NOT_YET_AVAILABLE: 'notYetAvailable',
  });
}
