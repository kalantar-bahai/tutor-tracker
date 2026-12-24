'use server';

import { revalidatePath } from 'next/cache';
import {
  addNote, deleteGathering, dismissCircleCreate, getTutorCircles, saveGathering, setMySectionNote, type CircleOverview, type GatheringInput, type NoteInput,
} from '@/lib/clusterNotebook';
import { changeIdInput, deleteInput, gatheringInput, mySectionNoteInput, noteInput } from '@/lib/inputs';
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

/** One tutor's circles, for a Tutors row that opens: what cluster-notebook lets the caller see. */
export async function tutorCirclesAction(individualId: string): Promise<{ circles: CircleOverview[] } | { problem: Problem }> {
  if (!(await isSignedIn())) return { problem: 'signedOut' };
  if (typeof individualId !== 'string' || individualId === '' || individualId.length > 200) return { problem: 'failed' };
  const { data, problem } = await load('getTutorCircles', () => getTutorCircles(individualId));
  return problem ? { problem } : { circles: data };
}

/** Saves the caller's own note on a section, as typed; blank text deletes it. Only they see it. */
export async function setMySectionNoteAction(input: { sectionId: string; text: string }): Promise<SaveResult> {
  return save('setMySectionNote', mySectionNoteInput(input), async ({ sectionId, text }) => { await setMySectionNote(sectionId, text); });
}

/** Stops showing one of the caller's refused or failed study circle starts; cluster-notebook decides whether they may. */
export async function dismissCircleCreateAction(id: string): Promise<SaveResult> {
  return save('dismissCircleCreate', changeIdInput(id), dismissCircleCreate);
}
