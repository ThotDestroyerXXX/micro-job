"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { STACKED } from "@/components/stacked-table";
import { TableBody, TableCell, TableRow } from "@/components/ui/table";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { cn, formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AdminTable, { Column } from "./admin-table";
import Empty from "./empty";

const COLUMNS: Column[] = [
  { label: "Action", className: "md:w-44" },
  { label: "What" },
  { label: "Reason" },
  { label: "By", className: "md:w-36" },
  { label: "Date", className: "md:w-32" },
];

/** "ban_user" read as words. */
const words = (action: string) => {
  const text = action.replaceAll("_", " ");
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** What moderators did, the latest first. */
export default function LogTab() {
  const trpc = useTRPC();
  const query = useInfiniteQuery(
    trpc.admin.log.infiniteQueryOptions({}, offsetPaging)
  );
  const log = query.data && loadedItems(query.data.pages, (item) => item.id);

  if (!log) return <Empty text={query.error?.message ?? "Loading..."} />;
  if (log.length === 0) return <Empty text='Nothing has been done yet.' />;
  return (
    <div className='space-y-3'>
      <AdminTable label='Log' columns={COLUMNS}>
        <TableBody className={STACKED.body}>
          {log.map((entry) => (
            <TableRow key={entry.id} className={STACKED.row}>
              <TableCell
                className={cn(STACKED.lead, "px-3 align-top font-medium")}
              >
                {words(entry.action)}
              </TableCell>
              <TableCell
                data-label='What'
                className={cn(STACKED.block, "px-3 align-top")}
              >
                {entry.summary}
              </TableCell>
              <TableCell
                data-label='Reason'
                className={cn(STACKED.block, "px-3 align-top")}
              >
                {entry.note}
              </TableCell>
              <TableCell
                data-label='By'
                className={cn(STACKED.cell, "px-3 align-top whitespace-normal")}
              >
                <span className='min-w-0 break-words'>
                  {entry.admin ?? "A former administrator"}
                </span>
              </TableCell>
              <TableCell
                data-label='Date'
                className={cn(STACKED.cell, "px-3 align-top")}
              >
                {formatDateShort(entry.createdAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </AdminTable>
      <LoadMore query={query} />
    </div>
  );
}
