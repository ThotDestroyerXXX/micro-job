import { useId } from "react";

/** One headed group of fields of the job form. */
export default function FormGroup({
  title,
  description,
  children,
}: Readonly<{
  title: string;
  description?: string;
  children: React.ReactNode;
}>) {
  const id = useId();
  return (
    <section aria-labelledby={id} className='space-y-5 p-4 sm:p-6'>
      <div>
        {/* Focused when a step opens, so that reading starts here */}
        <h2 id={id} tabIndex={-1} className='text-base font-semibold'>
          {title}
        </h2>
        {description && (
          <p className='mt-1 text-sm text-muted-foreground'>{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}
