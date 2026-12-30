import 'server-only';
import { madeUpData } from '../madeUpSwitch';
import { api } from './api';
import type { CircleEdit, CircleEnding, CircleStartInput, GatheringInput, Me, NewPerson, NoteInput, PersonChange, TutorData } from './types';

// The cluster-notebook client: import from '@/lib/clusterNotebook'. Screens only use these functions.

async function source(): Promise<TutorData> {
  // NODE_ENV is spelled out here so that `next build` drops the import, and with it the made-up data.
  if (process.env.NODE_ENV !== 'production') {
    if (madeUpData()) return (await import('./madeUp')).madeUp;
  }
  return api;
}

export const getMe = async () => (await source()).getMe();
export const getMyCircles = async () => (await source()).getMyCircles();
export const getMyParticipants = async () => (await source()).getMyParticipants();
export const getCircle = async (id: string) => (await source()).getCircle(id);
export const getGathering = async (id: string) => (await source()).getGathering(id);
export const getProgress = async (individualId: string) => (await source()).getProgress(individualId);
export const saveGathering = async (input: GatheringInput) => (await source()).saveGathering(input);
export const deleteGathering = async (id: string, version: number) => (await source()).deleteGathering(id, version);
export const addNote = async (input: NoteInput) => (await source()).addNote(input);
export const canAccompany = async () => (await source()).canAccompany();
export const getAreaCircles = async (includeCompleted: boolean) => (await source()).getAreaCircles(includeCompleted);
export const getStudyTutors = async () => (await source()).getStudyTutors();
export const getTutorCircles = async (individualId: string) => (await source()).getTutorCircles(individualId);
export const getMyStudy = async () => (await source()).getMyStudy();
export const getMyCircle = async (id: string) => (await source()).getMyCircle(id);
export const getCircleStarts = async () => (await source()).getCircleStarts();
export const dismissCircleCreate = async (id: string) => (await source()).dismissCircleCreate(id);
export const getCircleRosters = async (id: string) => (await source()).getCircleRosters(id);
export const endCircle = async (ending: CircleEnding) => (await source()).endCircle(ending);
export const editCircle = async (edit: CircleEdit) => (await source()).editCircle(edit);
export const changeCirclePerson = async (change: PersonChange) => (await source()).changeCirclePerson(change);
export const cancelCircleChange = async (id: string) => (await source()).cancelCircleChange(id);
export const deleteCircle = async (id: string) => (await source()).deleteCircle(id);
export const newPersonTemplate = async (cluster: string) => (await source()).newPersonTemplate(cluster);
export const createPerson = async (person: NewPerson) => (await source()).createPerson(person);
export const getStudyItems = async () => (await source()).getStudyItems();
export const startCircle = async (input: CircleStartInput) => (await source()).startCircle(input);
export const searchPeople = async (placeId: string, search: string, limit: number) => (await source()).searchPeople(placeId, search, limit);
export const setMySectionNote = async (sectionId: string, text: string) => (await source()).setMySectionNote(sectionId, text);
export const checkMyStudyInSrp = async (individualId?: string) => (await source()).checkMyStudyInSrp(individualId);
export const getMySrpCheck = async (individualId?: string) => (await source()).getMySrpCheck(individualId);

/** How to address the person: nickname, else first name, else family name. */
export function displayName(me: Me): string {
  return me.nickname || me.firstName || me.familyName || '';
}

export { ClusterNotebookForbiddenError, ClusterNotebookCodedError } from './request';
export { NotFoundError } from './api';
export type * from './types';
