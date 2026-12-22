import { connection } from 'next/server';
import { getTranslations } from 'next-intl/server';
import { legalContact } from '@/lib/legalContact';

/**
 * The contact for privacy and terms questions, from LEGAL_CONTACT. Read at request time, not at build time,
 * so the value set in Vercel's environment is the one shown, and it is never written into the build output.
 */
export default async function LegalContact() {
  await connection();
  const contact = legalContact();
  if (!contact) return <em>{(await getTranslations('legal'))('contactPending')}</em>;
  return <ContactText contact={contact} />;
}

export function ContactText({ contact }: { contact: NonNullable<ReturnType<typeof legalContact>> }) {
  return <>{contact.before}{contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}{contact.after}</>;
}
