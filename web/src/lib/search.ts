const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether every word of `search` is in `name`, ignoring case and accents. */
export function nameMatches(name: string, search: string): boolean {
  const folded = fold(name);
  return fold(search).split(/\s+/).every(word => folded.includes(word));
}
