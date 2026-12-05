import { Empty, EmptyDescription } from "@/components/ui/empty";
import { unlisted } from "@/lib/page-metadata";
import { requireSession } from "@/lib/session";

export const metadata = unlisted("Messages");

/** The empty side of a wide screen; the list itself comes with the layout. */
export default async function Page() {
  await requireSession();

  return (
    <Empty className='h-full'>
      <EmptyDescription>Choose a conversation to read it.</EmptyDescription>
    </Empty>
  );
}
