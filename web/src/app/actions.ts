'use server';

import { revalidatePath } from 'next/cache';
import { addNote, deleteGathering, saveGathering, type GatheringInput, type NoteInput } from '@/lib/clusterNotebook';
import { deleteInput, gatheringInput, noteInput } from '@/lib/inputs';
import { load, type Problem } from '@/lib/problem';
import { isSignedIn } from '@/lib/session';

/** What went wrong, or null when it was saved. */
export type SaveResult = Problem | null;

async function save<T>(what: string, input: T | null, write: (input: T) => Promise<void>): Promise<SaveResult> {
  if (!(await isSignedIn())) return 'signedOut';
  if (!input) return 'failed';
  const { problem } = await load(what, () => write(input));
  if (problem) return problem;
  revalidatePath('/', 'layout');
  return null;
}

export async function saveGatheringAction(input: GatheringInput): Promise<SaveResult> {
  return save('saveGathering', gatheringInput(input), saveGathering);
}

export async function addNoteAction(input: NoteInput): Promise<SaveResult> {
  return save('addNote', noteInput(input), addNote);
}

export async function deleteGatheringAction(input: { id: string; version: number }): Promise<SaveResult> {
  return save('deleteGathering', deleteInput(input), ({ id, version }) => deleteGathering(id, version));
}
