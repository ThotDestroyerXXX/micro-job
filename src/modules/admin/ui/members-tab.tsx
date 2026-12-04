"use client";
import Link from "next/link";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { Badge } from "@/components/ui/badge";
import { offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AccountActions from "./account-actions";
import Empty from "./empty";
import ListControls, { useListControls } from "./list-controls";
import type { AdminActions } from "./use-admin-actions";

export default function MembersTab({
  actions,
}: Readonly<{ actions: AdminActions }>) {
  const trpc = useTRPC();
  const controls = useListControls();
  const query = useInfiniteQuery(
    trpc.admin.members.infiniteQueryOptions(controls.input, {
      ...offsetPaging,
      placeholderData: keepPreviousData,
    })
  );
  const members = query.data?.pages.flatMap((page) => page.items);

  return (
    <div className='space-y-3'>
      <ListControls
        controls={controls}
        label='Search by name, username or email'
        flagged='Suspended'
      />
      {!members ? (
        <Empty text={query.error?.message ?? "Loading..."} />
      ) : members.length === 0 ? (
        <Empty text='No members found.' />
      ) : (
        <ul className='space-y-3'>
          {members.map((person) => (
            <li
              key={person.id}
              aria-label={person.name}
              className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow'
            >
              <div className='min-w-0 text-sm'>
                <p className='flex flex-wrap items-center gap-2'>
                  <Link
                    href={`/users/${person.id}`}
                    className='font-medium break-all text-blue-600'
                  >
                    {person.name}
                  </Link>
                  {person.banned && (
                    <Badge variant='destructive'>Suspended</Badge>
                  )}
                  {person.isAdmin && <Badge variant='secondary'>Admin</Badge>}
                </p>
                <p className='break-all text-gray-600'>
                  {person.username && `@${person.username} · `}
                  {person.email}
                </p>
                <p className='text-gray-500'>
                  Joined {formatDateShort(person.joinedAt)}
                  {person.openReports > 0 &&
                    ` · ${person.openReports} open report${person.openReports === 1 ? "" : "s"}`}
                </p>
                {person.banned && (
                  <p className='break-words text-gray-600'>{person.reason}</p>
                )}
              </div>
              {!person.isAdmin && (
                <AccountActions
                  actions={actions}
                  userId={person.id}
                  name={person.name}
                  banned={person.banned}
                />
              )}
            </li>
          ))}
        </ul>
      )}
      <LoadMore query={query} />
    </div>
  );
}
