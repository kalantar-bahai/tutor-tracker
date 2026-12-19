import type { RosterPerson, Unit } from './clusterNotebook/types';

export const toggled = (ids: string[], id: string) => (ids.includes(id) ? ids.filter(i => i !== id) : [...ids, id]);

/** Everyone who can be ticked: the roster, then those who came but have since left it. */
export function people(roster: RosterPerson[], attendees: RosterPerson[]): (RosterPerson & { left: boolean })[] {
  return [
    ...roster.map(p => ({ ...p, left: false })),
    ...attendees.filter(a => !roster.some(p => p.id === a.id)).map(p => ({ ...p, left: true })),
  ];
}

/** The unit to open on: the first with a chosen section, else the first not finished, else the last. */
export function firstUnit(units: Unit[], chosen: string[], before: string[]): Unit | undefined {
  return units.find(u => u.sections.some(s => chosen.includes(s.id)))
    ?? units.find(u => u.sections.some(s => !before.includes(s.id)))
    ?? units.at(-1);
}
