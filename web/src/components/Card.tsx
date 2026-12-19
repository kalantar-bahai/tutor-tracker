/** A white card; with a title, the light blue uppercase heading nucleus-assistant uses. */
export default function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="overflow-hidden rounded-[10px] border border-[#e2e8f0] bg-white">
      {title && (
        <h2 className="border-b border-[#bee3f8] bg-[#ebf4ff] px-4 py-[9px] text-[11px] font-bold uppercase tracking-[0.04em] text-[#2c5282]">
          {title}
        </h2>
      )}
      {children}
    </section>
  );
}
