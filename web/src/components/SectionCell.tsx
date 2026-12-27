import type { Route } from 'next';
import Link from 'next/link';

/**
 * A section's square, one look wherever a section grid appears (#109): its number; dark where studied, outlined where
 * not; an orange bar where facilitated; ✎ where it has a note. A link when it opens somewhere, else a list item.
 */
export default function SectionCell({ number, label, studied, facilitated = false, noted = false, href }: {
  number: number; label: string; studied: boolean; facilitated?: boolean; noted?: boolean; href?: string;
}) {
  const className = `cell h-9 rounded-md text-[13px] ${studied ? 'cell-on' : ''}`;
  const marks = (
    <>
      {facilitated && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[4px] border-t border-white bg-[#c05621]" />}
      {noted && <span aria-hidden="true" className="absolute -top-[2px] left-[2px] text-[10px]">✎</span>}
    </>
  );
  if (href) return <Link href={href as Route} aria-label={label} className={className}>{number}{marks}</Link>;
  return (
    <li className={className}>
      <span aria-hidden="true">{number}</span>
      <span className="sr-only">{label}</span>
      {marks}
    </li>
  );
}
