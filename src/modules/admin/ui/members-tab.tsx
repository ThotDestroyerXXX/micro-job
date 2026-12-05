"use client";
import Link from "next/link";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { STACKED } from "@/components/stacked-table";
import StatusBadge from "@/components/status-badge";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { offsetPaging } from "@/lib/paging";
import { cn, formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AccountActions from "./account-actions";
import AdminTable, { Column } from "./admin-table";
import Empty from "./empty";
import ListControls, { useListControls } from "./list-controls";
import type { AdminActions } from "./use-admin-actions";

const COLUMNS: Column[] = [
  { label: "Member" },
  { label: "Contact", className: "md:w-[30%]" },
  { label: "Joined", className: "md:w-28" },
  { label: "Open reports", className: "md:w-20" },
  { label: "Actions", className: "md:w-40", unnamed: true },
];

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
        <AdminTable label='Members' columns={COLUMNS}>
          <TableBody className={STACKED.body}>
            {members.map((person) => (
              <TableRow
                key={person.id}
                aria-label={person.name}
                className={STACKED.row}
              >
                <TableCell
                  className={cn(STACKED.lead, "px-3 whitespace-normal")}
                >
                  <div className='flex flex-wrap items-center gap-2'>
                    <Link
                      href={`/users/${person.id}`}
                      className='font-medium break-words hover:underline'
                    >
                      {person.name}
                    </Link>
                    {person.banned && (
                      <StatusBadge tone='bad'>Suspended</StatusBadge>
                    )}
                    {person.isAdmin && (
                      <StatusBadge tone='plain'>Admin</StatusBadge>
                    )}
                  </div>
                  {person.banned && (
                    <p className='break-words text-muted-foreground'>
                      {person.reason}
                    </p>
                  )}
                </TableCell>
                <TableCell
                  data-label='Contact'
                  className={cn(STACKED.block, "px-3")}
                >
                  <p className='break-words'>{person.email}</p>
                  {person.username && (
                    <p className='break-words text-muted-foreground'>
                      @{person.username}
                    </p>
                  )}
                </TableCell>
                <TableCell
                  data-label='Joined'
                  className={cn(STACKED.cell, "px-3")}
                >
                  {formatDateShort(person.joinedAt)}
                </TableCell>
                <TableCell
                  data-label='Open reports'
                  className={cn(STACKED.cell, "px-3")}
                >
                  {person.openReports > 0 ? (
                    <StatusBadge tone='waiting'>
                      {person.openReports}
                    </StatusBadge>
                  ) : (
                    <span className='text-muted-foreground'>None</span>
                  )}
                </TableCell>
                <TableCell className='px-3 text-right max-md:p-0 max-md:text-left'>
                  {!person.isAdmin && (
                    <AccountActions
                      actions={actions}
                      userId={person.id}
                      name={person.name}
                      banned={person.banned}
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </AdminTable>
      )}
      <LoadMore query={query} />
    </div>
  );
}
