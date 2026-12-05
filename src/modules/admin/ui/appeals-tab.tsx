"use client";
import { useState } from "react";
import Link from "next/link";
import { useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { Card, CardContent } from "@/components/ui/card";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import Empty from "./empty";
import NoteAction from "./note-action";
import type { AdminActions } from "./use-admin-actions";

type Status = "open" | "decided";

export default function AppealsTab({
  actions,
}: Readonly<{ actions: AdminActions }>) {
  const trpc = useTRPC();
  const [status, setStatus] = useState<Status>("open");
  const query = useInfiniteQuery(
    trpc.admin.appeals.infiniteQueryOptions({ status }, offsetPaging)
  );
  const appeals =
    query.data && loadedItems(query.data.pages, (item) => item.id);

  return (
    <div className='space-y-4'>
      <label className='flex items-center gap-2 text-sm'>
        Show
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as Status)}
          className='h-9 rounded-md border bg-white px-2 capitalize'
        >
          <option value='open'>open</option>
          <option value='decided'>decided</option>
        </select>
        appeals
      </label>

      {!appeals ? (
        <Empty text={query.error?.message ?? "Loading..."} />
      ) : appeals.length === 0 ? (
        <Empty text={`No ${status} appeals.`} />
      ) : (
        appeals.map((item) => (
          <Card
            key={item.id}
            role='article'
            aria-label={`Appeal by ${item.name}`}
            className='border-0 bg-white py-5 shadow'
          >
            <CardContent className='space-y-3 text-sm'>
              <p>
                <Link
                  href={`/users/${item.userId}`}
                  className='font-semibold text-blue-600'
                >
                  {item.name}
                </Link>
                <span className='text-gray-500'>
                  {" "}
                  · {formatDateShort(item.submittedAt!)}
                </span>
              </p>
              <p className='break-words text-gray-600'>
                Suspended because: {item.reason}
              </p>
              <p className='whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3'>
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
                    label='Keep Suspended'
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
            </CardContent>
          </Card>
        ))
      )}
      <LoadMore query={query} />
    </div>
  );
}
