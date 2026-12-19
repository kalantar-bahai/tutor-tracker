import { gql, request } from './request';
import type { Me, TutorData } from './types';

/** The screen needs a part of cluster-notebook's API that isn't connected yet (its #502). */
export class NotConnectedError extends Error {}

const GET_ME = gql('GetMe', 'query GetMe { me { id firstName familyName nickname } }');

const notConnected = async (): Promise<never> => {
  throw new NotConnectedError('not connected to cluster-notebook yet');
};

export const api: TutorData = {
  /** Null when the Clerk user isn't linked to a person in cluster-notebook. */
  getMe: async () => (await request<{ me: Me | null }>(GET_ME)).me,
  getMyCircles: notConnected,
  getMyParticipants: notConnected,
  getCircle: notConnected,
  getGathering: notConnected,
  getProgress: notConnected,
  getSectionDetail: notConnected,
  saveGathering: notConnected,
  addNote: notConnected,
};
