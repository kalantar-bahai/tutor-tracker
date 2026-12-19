import type { SectionRef } from './clusterNotebook/types';

/** Section numbers as ranges: [1, 2, 3, 5] is "1–3, 5". */
export function ranges(numbers: number[]): string {
  const sorted = [...new Set(numbers)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < sorted.length; i++) {
    const from = sorted[i];
    while (sorted[i + 1] === sorted[i] + 1) i++;
    parts.push(from === sorted[i] ? `${from}` : `${from}–${sorted[i]}`);
  }
  return parts.join(', ');
}

/** Sections grouped by unit, in order, for text such as "Unit 2, sections 4–6". */
export function byUnit(sections: SectionRef[]): { unit: number; count: number; ranges: string }[] {
  const units = new Map<number, number[]>();
  for (const s of sections) units.set(s.unitNumber, [...(units.get(s.unitNumber) ?? []), s.number]);
  return [...units].sort(([a], [b]) => a - b)
    .map(([unit, numbers]) => ({ unit, count: new Set(numbers).size, ranges: ranges(numbers) }));
}
