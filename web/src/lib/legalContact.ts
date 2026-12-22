import 'server-only';

const EMAIL = /[^\s<>(),;:"]+@[^\s<>(),;:"]+\.[^\s<>(),;:".]+/;

/** LEGAL_CONTACT split around the first email address in it, which becomes a mailto: link. Null when unset or blank. */
export function legalContact(value = process.env.LEGAL_CONTACT): { before: string; email: string | null; after: string } | null {
  const text = value?.trim();
  if (!text) return null;
  const match = EMAIL.exec(text);
  if (!match) return { before: text, email: null, after: '' };
  return { before: text.slice(0, match.index), email: match[0], after: text.slice(match.index + match[0].length) };
}
