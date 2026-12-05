"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import Empty from "./empty";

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
      <ol className='divide-y rounded-xl bg-white px-4 text-sm shadow'>
        {log.map((entry) => (
          <li key={entry.id} className='py-3 break-words'>
            <span className='font-medium capitalize'>
              {entry.action.replace("_", " ")}
            </span>
            : {entry.summary}
            <p className='text-gray-600'>{entry.note}</p>
            <p className='text-xs text-gray-400'>
              {entry.admin ?? "A former administrator"} ·{" "}
              {formatDateShort(entry.createdAt)}
            </p>
          </li>
        ))}
      </ol>
      <LoadMore query={query} />
    </div>
  );
}
