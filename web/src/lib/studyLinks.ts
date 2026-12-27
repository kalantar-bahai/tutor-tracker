import type { Route } from 'next';

/** Whose study a view shows (#87): the caller's own (My study), or another person's (their page). */
export type StudyOwner = { kind: 'mine' } | { kind: 'person'; id: string };

export const MINE: StudyOwner = { kind: 'mine' };

const enc = encodeURIComponent;

/** Where a study view's links go: its page with no book open, a book opened below, a section, and a circle. */
export function studyLinks(owner: StudyOwner) {
  const base = owner.kind === 'mine' ? '/?tab=study' : `/people/${enc(owner.id)}`;
  return {
    base: base as Route,
    book: (key: string) => `${base}${owner.kind === 'mine' ? '&' : '?'}book=${enc(key)}` as Route,
    /** A section; from a circle's row, with that circle, which its page marks "this circle" (#111). */
    section: (id: string, circleId?: string | null) =>
      `${owner.kind === 'mine' ? `/study/sections/${enc(id)}` : `/people/${enc(owner.id)}/sections/${enc(id)}`}${circleId ? `?circle=${enc(circleId)}` : ''}` as Route,
    /**
     * The caller's own circle: one they tutored, open or ended, opens the circle page (#101), whose Back returns to the
     * book it was opened from; one they took part in, their own view. Another person's circles aren't linked.
     */
    circle: (id: string, role: 'tutor' | 'participant', bookKey: string) =>
      (owner.kind === 'mine'
        ? (role === 'tutor' ? `/circles/${enc(id)}?from=study&book=${enc(bookKey)}` : `/study/circles/${enc(id)}`) as Route : null),
  };
}
