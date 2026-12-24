/**
 * A white card; with a title, the light blue uppercase heading nucleus-assistant uses.
 * An action (such as a small link) sits at the right of the heading; the heading row then grows to a 44px tap target.
 */
export default function Card({ title, action, children }: { title?: string; action?: React.ReactNode; children: React.ReactNode }) {
  const heading = 'text-[11px] font-bold uppercase tracking-[0.04em] text-[#2c5282]';
  return (
    <section className="overflow-hidden rounded-[10px] border border-[#e2e8f0] bg-white">
      {title && !action && (
        <h2 className={`border-b border-[#bee3f8] bg-[#ebf4ff] px-4 py-[9px] ${heading}`}>{title}</h2>
      )}
      {title && action && (
        <div className="flex min-h-11 items-center justify-between gap-2 border-b border-[#bee3f8] bg-[#ebf4ff] pl-4">
          <h2 className={heading}>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
