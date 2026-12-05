"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { EmptyLine, Panel } from "@/components/panel";
import { Button } from "@/components/ui/button";
import { useTRPC } from "@/trpc/client";
import { useBlock } from "./use-block";

export default function BlockedSection() {
  const trpc = useTRPC();
  const blocked = useQuery(trpc.block.list.queryOptions());
  const block = useBlock();

  return (
    <Panel title='Blocked members' anchor='blocked'>
      <p className='border-b px-4 py-3 text-sm text-muted-foreground'>
        Block someone from their profile page.
      </p>
      {!blocked.data ? (
        <p className='p-4 text-sm text-muted-foreground'>
          {blocked.error?.message ?? "Loading..."}
        </p>
      ) : blocked.data.length === 0 ? (
        <EmptyLine>You have not blocked anyone.</EmptyLine>
      ) : (
        <ul className='divide-y text-sm'>
          {blocked.data.map((person) => (
            <li
              key={person.id}
              className='flex items-center justify-between gap-3 px-4 py-3'
            >
              <Link
                href={`/users/${person.id}`}
                className='min-w-0 break-words text-primary underline'
              >
                {person.name}
              </Link>
              <Button
                variant='outline'
                size='sm'
                disabled={block.isBusy}
                onClick={() => block.remove.mutate({ userId: person.id })}
              >
                Unblock
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
