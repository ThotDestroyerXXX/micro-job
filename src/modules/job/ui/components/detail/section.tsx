import { useId } from "react";

/** One headed part of the job page. */
export function Section({
  title,
  children,
}: Readonly<{ title: string; children: React.ReactNode }>) {
  const id = useId();
  return (
    <section aria-labelledby={id} className='space-y-3 p-4 sm:p-6'>
      <h2 id={id} className='text-base font-semibold'>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** Labelled facts, side by side where there is room. */
export function Facts({
  items,
}: Readonly<{
  items: (readonly [string, React.ReactNode] | false | null | undefined)[];
}>) {
  return (
    <dl className='grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-y-2'>
      {items
        .filter((item) => !!item)
        .map(([label, value]) => (
          <div key={label} className='contents'>
            <dt className='text-muted-foreground max-sm:mt-2'>{label}</dt>
            <dd className='min-w-0 break-words'>{value}</dd>
          </div>
        ))}
    </dl>
  );
}
