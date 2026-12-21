import type { Member, SectionRef } from './clusterNotebook/types';
import { unitsOf, type Unit } from './sections';

export const toggled = (ids: string[], id: string) => (ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]);

/** Everyone who can be ticked: the roster, then those who came whose key isn't on it now. */
export function people(roster: Member[], attendees: Member[]): (Member & { offRoster: boolean })[] {
  return [
    ...roster.map(p => ({ ...p, offRoster: false })),
    ...attendees.filter(a => !roster.some(p => p.attendeeKey === a.attendeeKey)).map(p => ({ ...p, offRoster: true })),
  ];
}

/**
 * The sections the form offers, by unit: the circle's, without retired ones, plus any this gathering
 * already has (a retired one, or one the circle no longer covers) so an edit keeps them.
 */
export function offeredUnits(circleSections: SectionRef[], chosen: SectionRef[]): Unit[] {
  const kept = circleSections.filter(s => !s.retired || chosen.some(c => c.id === s.id));
  return unitsOf([...kept, ...chosen.filter(c => !kept.some(s => s.id === c.id))]);
}

/** The unit to open on: the first with a chosen section, else the first not finished, else the last. */
export function firstUnit(units: Unit[], chosen: string[], before: string[]): Unit | undefined {
  return units.find(u => u.sections.some(s => chosen.includes(s.id)))
    ?? units.find(u => u.sections.some(s => !before.includes(s.id)))
    ?? units.at(-1);
}
