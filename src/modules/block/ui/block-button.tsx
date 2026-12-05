"use client";
import { Ban } from "lucide-react";
import ActionDialog from "@/components/action-dialog";
import { Button } from "@/components/ui/button";
import { useBlock } from "./use-block";

export default function BlockButton({
  userId,
  name,
  blocked,
}: Readonly<{ userId: string; name: string; blocked: boolean }>) {
  const block = useBlock();

  if (blocked) {
    return (
      <Button
        variant='outline'
        size='sm'
        disabled={block.isBusy}
        onClick={() => block.remove.mutate({ userId })}
      >
        Unblock
      </Button>
    );
  }
  return (
    <ActionDialog
      trigger={
        <Button variant='ghost' size='sm' className='text-muted-foreground'>
          <Ban />
          Block
        </Button>
      }
      title={`Block ${name}?`}
      description='Neither of you can message the other or apply to the other’s jobs. Undecided applications between you close. Accepted work carries on until it is completed or cancelled. They are not told.'
      submitLabel='Block member'
      destructive
      disabled={block.isBusy}
      submit={() => block.add.mutateAsync({ userId })}
    />
  );
}
