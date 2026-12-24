import type { GatheringInput, NoteInput } from './clusterNotebook/types';

// Server actions can be called with anything, so what arrives is checked here before it is sent on.

const text = (value: unknown): value is string => typeof value === 'string' && value !== '';
const textOrNull = (value: unknown): value is string | null => value === null || text(value);
const ids = (value: unknown): value is string[] => Array.isArray(value) && value.every(text);

export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** The gathering to save, or null when it isn't one. */
export function gatheringInput(value: unknown): GatheringInput | null {
  if (typeof value !== 'object' || value === null) return null;
  const { id, version, circleId, date, attendeeKeys, sectionIds, note, clientKey } = value as Record<string, unknown>;
  if (!textOrNull(id) || !(version === null || Number.isInteger(version)) || (id === null) !== (version === null)) return null;
  if (!text(circleId) || !isDate(date) || !ids(attendeeKeys) || attendeeKeys.length === 0 || !ids(sectionIds)) return null;
  if (typeof note !== 'string' || !text(clientKey)) return null;
  return { id, version: version as number | null, circleId, date, attendeeKeys, sectionIds, note: note.trim(), clientKey };
}

/** The note to add, or null when it isn't one. */
export function noteInput(value: unknown): NoteInput | null {
  if (typeof value !== 'object' || value === null) return null;
  const { individualId, sectionId, circleId, text: words, clientKey } = value as Record<string, unknown>;
  if (!text(individualId) || !textOrNull(sectionId) || !textOrNull(circleId) || !text(clientKey)) return null;
  if (typeof words !== 'string' || !words.trim()) return null;
  return { individualId, sectionId, circleId, text: words.trim(), clientKey };
}

/** The gathering to delete, or null when it isn't one. */
export function deleteInput(value: unknown): { id: string; version: number } | null {
  if (typeof value !== 'object' || value === null) return null;
  const { id, version } = value as Record<string, unknown>;
  if (!text(id) || !Number.isInteger(version)) return null;
  return { id, version: version as number };
}

/** A note of the caller's own on a section, or null when it isn't one. The text as typed: blank deletes the note. */
export function mySectionNoteInput(value: unknown): { sectionId: string; text: string } | null {
  if (typeof value !== 'object' || value === null) return null;
  const { sectionId, text: words } = value as Record<string, unknown>;
  if (!text(sectionId) || typeof words !== 'string') return null;
  return { sectionId, text: words };
}

/** A change's id (a study circle start to dismiss), or null when it isn't one. */
export const changeIdInput = (value: unknown): string | null => (text(value) && value.length <= 200 ? value : null);
