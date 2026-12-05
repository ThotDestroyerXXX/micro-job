import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
} from "@/components/ui/empty";

/** A page that only has something to say, and one thing to do about it. */
export default function PlainNotice({
  title,
  text,
  children,
}: Readonly<{ title: string; text: string; children: React.ReactNode }>) {
  return (
    <main className='mx-auto flex min-h-[70vh] max-w-lg flex-col p-4 sm:p-6'>
      <Empty>
        <EmptyHeader>
          <h1 className='text-2xl font-semibold tracking-tight'>{title}</h1>
          <EmptyDescription>{text}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>{children}</EmptyContent>
      </Empty>
    </main>
  );
}
