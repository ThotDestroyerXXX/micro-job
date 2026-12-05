import { Empty, EmptyDescription, EmptyHeader } from "@/components/ui/empty";

export default function DeletedAccount() {
  return (
    <main className='mx-auto min-h-[60vh] max-w-lg p-4 sm:p-6'>
      <Empty className='flex-none border bg-card'>
        <EmptyHeader>
          <h1 className='text-lg font-semibold'>This account was deleted</h1>
          <EmptyDescription>
            Work and messages you shared with them are still in your own history.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    </main>
  );
}
