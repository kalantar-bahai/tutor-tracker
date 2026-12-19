export default function Page({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">{children}</main>;
}

/** Small explanatory text. */
export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] leading-[1.4] text-[#4a5568]">{children}</p>;
}
