import { useTranslations } from 'next-intl';
import type { Contact } from '@/lib/clusterNotebook/types';
import Card from './Card';

// Only what a phone can dial; anything else is shown as text without a link.
const dialable = (phone: string) => phone.replace(/[^\d+]/g, '');
const EMAIL = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/;

/** A participant's phone, email and address, read only, as cluster-notebook holds them. */
export default function ContactDetails({ contact }: { contact: Contact }) {
  const t = useTranslations('contact');
  const rows = [
    ...contact.phones.map(p => ({ label: t('phone'), text: p, href: dialable(p).length >= 3 ? `tel:${dialable(p)}` : null })),
    ...contact.emails.map(e => ({ label: t('email'), text: e, href: EMAIL.test(e) ? `mailto:${e}` : null })),
    ...(contact.address ? [{ label: t('address'), text: contact.address, href: null }] : []),
  ];
  return (
    <Card title={t('title')}>
      {rows.length === 0 && <p className="p-4 text-[15px]">{t('none')}</p>}
      {rows.map(r => (
        <div key={`${r.label}${r.text}`} className="flex min-h-11 items-center gap-3 border-b border-[#edf2f7] px-4 py-2 text-[15px] last:border-b-0">
          <span className="w-16 shrink-0 text-[13px] text-[#4a5568]">{r.label}</span>
          {r.href ? <a href={r.href} className="break-all text-[#2c5282] underline">{r.text}</a> : <span className="whitespace-pre-line">{r.text}</span>}
        </div>
      ))}
    </Card>
  );
}
