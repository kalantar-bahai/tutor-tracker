import { gql, request } from './request';

/** The signed-in person, as cluster-notebook knows them (Query.me). */
export interface Me {
  id: string;
  firstName: string | null;
  familyName: string | null;
  nickname: string | null;
}

const GET_ME = gql('GetMe', 'query GetMe { me { id firstName familyName nickname } }');

/** Null when the Clerk user isn't linked to a person in cluster-notebook. */
export async function getMe(): Promise<Me | null> {
  return (await request<{ me: Me | null }>(GET_ME)).me;
}

/** How to address the person: nickname, else first name, else family name. */
export function displayName(me: Me): string {
  return me.nickname || me.firstName || me.familyName || '';
}
