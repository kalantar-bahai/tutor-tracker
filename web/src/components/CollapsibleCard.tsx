'use client';

import { useId, useState, type ReactNode } from 'react';

/**
 * A Card whose heading opens and closes it (#72): the heading is a button saying whether it is expanded, and an action
 * (such as "+ Add") stays beside it, outside the button.
 */
export default function CollapsibleCard({ title, action, defaultOpen, children }: {
  title: string; action?: ReactNode; defaultOpen: boolean; children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const body = useId();
  return (
    <section className="overflow-hidden rounded-[10px] border border-[#e2e8f0] bg-white">
      <div className={`flex min-h-11 items-center justify-between gap-2 bg-[#ebf4ff] ${open ? 'border-b border-[#bee3f8]' : ''}`}>
        <h2 className="flex-1">
          <button type="button" aria-expanded={open} aria-controls={body} onClick={() => setOpen(!open)}
            className="flex min-h-11 w-full items-center gap-2 pl-4 pr-2 text-left text-[11px] font-bold uppercase tracking-[0.04em] text-[#2c5282]">
            <span aria-hidden="true" className="w-3 text-[13px]">{open ? '▾' : '▸'}</span>
            {title}
          </button>
        </h2>
        {action}
      </div>
      <div id={body} hidden={!open}>{children}</div>
    </section>
  );
}
