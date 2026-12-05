"use client";
import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import LoadMore from "@/components/load-more";
import { ReportStatus } from "@/db/enums";
import { loadedItems, offsetPaging } from "@/lib/paging";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AdminTable, { Column } from "./admin-table";
import Empty from "./empty";
import OpeningRow, { useOpenRows } from "./opening-row";
import ReportDetail from "./report-detail";
import ShowSelect from "./show-select";
import type { AdminActions } from "./use-admin-actions";

const STATUSES: [ReportStatus, string][] = [
  ["open", "Open reports"],
  ["resolved", "Resolved reports"],
  ["dismissed", "Dismissed reports"],
];

const COLUMNS: Column[] = [
  { label: "Report", className: "md:w-48" },
  { label: "Reason" },
  { label: "About" },
  { label: "Date", className: "md:w-32" },
];

/** "job" as the start of a line: "Job report". */
const titleOf = (type: string) =>
  `${type.charAt(0).toUpperCase()}${type.slice(1)} report`;

export default function ReportsTab({
  actions,
  linked,
}: Readonly<{
  actions: AdminActions;
  /** A report a notification led to, shown open */
  linked?: string;
}>) {
  const trpc = useTRPC();
  const [status, setStatus] = useState<ReportStatus>("open");
  const rows = useOpenRows(linked);
  const query = useInfiniteQuery(
    trpc.admin.reports.infiniteQueryOptions({ status }, offsetPaging)
  );
  const reports =
    query.data && loadedItems(query.data.pages, (item) => item.id);

  return (
    <div className='space-y-3'>
      <ShowSelect value={status} options={STATUSES} onChange={setStatus} />

      {!reports ? (
        <Empty text={query.error?.message ?? "Loading..."} />
      ) : reports.length === 0 ? (
        <Empty text={`No ${status} reports.`} />
      ) : (
        <AdminTable label='Reports' columns={COLUMNS}>
          {reports.map((item) => (
            <OpeningRow
              key={item.id}
              label={`${item.targetType} report`}
              title={titleOf(item.targetType)}
              cells={[
                ["Reason", item.reason],
                [
                  "About",
                  item.reported.banned
                    ? `${item.reported.name} (suspended)`
                    : item.reported.name,
                ],
                ["Date", formatDateShort(item.createdAt)],
              ]}
              isOpen={rows.isOpen(item.id)}
              onToggle={() => rows.toggle(item.id)}
            >
              <ReportDetail item={item} actions={actions} />
            </OpeningRow>
          ))}
        </AdminTable>
      )}
      <LoadMore query={query} />
    </div>
  );
}
