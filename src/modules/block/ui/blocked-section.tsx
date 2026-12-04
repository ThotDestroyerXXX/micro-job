"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Ban } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useTRPC } from "@/trpc/client";
import { useBlock } from "./use-block";

export default function BlockedSection() {
  const trpc = useTRPC();
  const blocked = useQuery(trpc.block.list.queryOptions());
  const block = useBlock();

  return (
    <Card>
      <CardHeader>
        <CardTitle className='flex items-center gap-2'>
          <Ban className='h-5 w-5' />
          Blocked Members
        </CardTitle>
        <CardDescription>
          Block someone from their profile page.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!blocked.data ? (
          <p className='text-sm text-gray-500'>
            {blocked.error?.message ?? "Loading..."}
          </p>
        ) : blocked.data.length === 0 ? (
          <p className='text-sm text-gray-500'>You have not blocked anyone.</p>
        ) : (
          <ul className='divide-y'>
            {blocked.data.map((person) => (
              <li
                key={person.id}
                className='flex items-center justify-between gap-3 py-2'
              >
                <Link
                  href={`/users/${person.id}`}
                  className='min-w-0 break-words text-blue-600'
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
      </CardContent>
    </Card>
  );
}
