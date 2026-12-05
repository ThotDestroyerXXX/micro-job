/** The top of a page: what it is, and what can be done from it. */
export default function PageHeader({
  title,
  description,
  children,
}: Readonly<{
  title: string;
  description?: string;
  /** The page's main buttons */
  children?: React.ReactNode;
}>) {
  return (
    <header className='flex flex-wrap items-end justify-between gap-3'>
      <div className='min-w-0'>
        <h1 className='text-2xl font-semibold tracking-tight break-words'>
          {title}
        </h1>
        {description && (
          <p className='mt-1 text-sm text-muted-foreground'>{description}</p>
        )}
      </div>
      {children}
    </header>
  );
}
