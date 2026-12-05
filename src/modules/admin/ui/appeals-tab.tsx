"use client";
import { useState } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { inferRouterOutputs } from "@trpc/server";
import LoadMore from "@/components/load-more";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import type { AppRouter } from "@/trpc/routers/_app";
import AdminTable, { Column } from "./admin-table";
import Empty from "./empty";
import NoteAction from "./note-action";
import OpeningRow, { useOpenRows } from "./opening-row";
import ShowSelect from "./show-select";
import type { AdminActions } from "./use-admin-actions";

type Status = "open" | "decided";
type Appeal =
  inferRouterOutputs<AppRouter>["admin"]["appeals"]["items"][number];

const STATUSES: [Status, string][] = [
  ["open", "Open appeals"],
  ["decided", "Decided appeals"],
];

const COLUMNS: Column[] = [
  { label: "Appeal", className: "md:w-56" },
  { label: "Suspended because" },
  { label: "Sent", className: "md:w-32" },
];

function AppealDetail({
  item,
  actions,
}: Readonly<{ item: Appeal; actions: AdminActions }>) {
  return (
    <div className='space-y-3'>
      <p className='break-words'>
        <Link
          href={`/users/${item.userId}`}
          className='font-medium text-primary underline'
        >
          {item.name}
        </Link>{" "}
        was suspended because: {item.reason}
      </p>
      <p className='border-l-2 pl-3 break-words whitespace-pre-wrap'>
        {item.message}
      </p>
      {item.outcome ? (
        <p className='font-medium'>
          {item.outcome === "lifted"
            ? "The suspension was lifted."
            : "The suspension stays."}
        </p>
      ) : (
        <div className='flex flex-wrap gap-2'>
          <NoteAction
            label='Lift suspension'
            title={`Let ${item.name} back in?`}
            description='They are emailed. Closed applications and cancelled work stay as they are.'
            disabled={actions.isBusy}
            run={(note) =>
              actions.decideAppeal.mutateAsync({
                appealId: item.id,
                decision: "lifted",
                note,
              })
            }
          />
          <NoteAction
            label='Keep suspended'
            title='Turn this appeal down?'
            description='They are emailed that the suspension stays, without your reason. They cannot appeal again.'
            destructive
            disabled={actions.isBusy}
            run={(note) =>
              actions.decideAppeal.mutateAsync({
                appealId: item.id,
                decision: "upheld",
                note,
              })
            }
          />
        </div>
      )}
    </div>
  );
}

export default function AppealsTab({
  actions,
  linked,
}: Readonly<{
  actions: AdminActions;
  /** An appeal a notification led to, shown open */
  linked?: string;
}>) {
  const trpc = useTRPC();
  const [status, setStatus] = useState<Status>("open");
  const rows = useOpenRows(linked);
  const query = useInfiniteQuery(
    trpc.admin.appeals.infiniteQueryOptions({ status }, offsetPaging)
  );
  const appeals =
    query.data && loadedItems(query.data.pages, (item) => item.id);

  return (
    <div className='space-y-3'>
      <ShowSelect value={status} options={STATUSES} onChange={setStatus} />

      {!appeals ? (
        <Empty text={query.error?.message ?? "Loading..."} />
      ) : appeals.length === 0 ? (
        <Empty text={`No ${status} appeals.`} />
      ) : (
        <AdminTable label='Appeals' columns={COLUMNS}>
          {appeals.map((item) => (
            <OpeningRow
              key={item.id}
              label={`Appeal by ${item.name}`}
              title={item.name}
              cells={[
                [
                  "Suspended because",
                  <span key='reason' className='line-clamp-2'>
                    {item.reason}
                  </span>,
                ],
                ["Sent", formatDateShort(item.submittedAt!)],
              ]}
              isOpen={rows.isOpen(item.id)}
              onToggle={() => rows.toggle(item.id)}
            >
              <AppealDetail item={item} actions={actions} />
            </OpeningRow>
          ))}
        </AdminTable>
      )}
      <LoadMore query={query} />
    </div>
  );
}
