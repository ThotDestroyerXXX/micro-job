"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Check, Download } from "lucide-react";
import PageHeader from "@/components/page-header";
import { Panel } from "@/components/panel";
import { STACKED } from "@/components/stacked-table";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { money } from "@/lib/money";
import { cn, formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import { useApplicationActions } from "../../hooks/use-application-actions";
import { earningsCsv } from "../../utils/csv";

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

/** Hands the browser a file to save. Made here: nothing is sent anywhere. */
function save(name: string, text: string) {
  // The mark at the start tells Excel the file is UTF-8
  const url = URL.createObjectURL(
    new Blob(["﻿", text], { type: "text/csv;charset=utf-8" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

const NUMBER = "text-right tabular-nums";

export default function EarningsView() {
  const trpc = useTRPC();
  const {
    data: { items, months },
  } = useSuspenseQuery(trpc.application.earnings.queryOptions());
  const { payment, isBusy } = useApplicationActions();

  const total = months.reduce((sum, month) => sum + month.total, 0);
  const received = months.reduce((sum, month) => sum + month.received, 0);

  return (
    <main className='mx-auto min-h-screen max-w-5xl space-y-4 p-4 sm:p-6'>
      <PageHeader
        title='Earnings'
        description='Completed work. Employers pay you directly; mark it here when the money arrives.'
      >
        {items.length > 0 && (
          <Button
            variant='outline'
            onClick={() => save("microjob-earnings.csv", earningsCsv(items))}
          >
            <Download />
            Download CSV
          </Button>
        )}
      </PageHeader>

      {items.length === 0 ? (
        <Empty className='rounded-md border bg-card'>
          <EmptyDescription>No completed work yet.</EmptyDescription>
          <EmptyContent>
            <Button asChild>
              <Link href='/applications'>My applications</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          <dl className='grid divide-y rounded-md border bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0'>
            {[
              { label: "Total earned", value: total },
              { label: "Payment received", value: received },
              { label: "Awaiting payment", value: total - received },
            ].map(({ label, value }) => (
              <div key={label} className='p-4'>
                <dt className='text-sm text-muted-foreground'>{label}</dt>
                <dd className='text-xl font-semibold tabular-nums'>
                  {money(value)}
                </dd>
              </div>
            ))}
          </dl>

          <Panel title='By month'>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className='px-4'>Month</TableHead>
                  <TableHead className={NUMBER}>Jobs</TableHead>
                  <TableHead className={NUMBER}>Earned</TableHead>
                  <TableHead className={cn(NUMBER, "px-4")}>Received</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {months.map((month) => (
                  <TableRow key={month.month}>
                    <TableCell className='px-4 whitespace-normal'>
                      {monthName(month.month)}
                    </TableCell>
                    <TableCell className={NUMBER}>{month.jobs}</TableCell>
                    <TableCell className={NUMBER}>
                      {money(month.total)}
                    </TableCell>
                    <TableCell className={cn(NUMBER, "px-4")}>
                      {money(month.received)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>

          <Panel title='By job'>
            <Table className={STACKED.table}>
              <TableHeader className={STACKED.header}>
                <TableRow>
                  <TableHead className='px-4'>Job</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead className={NUMBER}>Amount</TableHead>
                  <TableHead className='px-4 text-right'>Payment</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className={STACKED.body}>
                {items.map((item) => (
                  <TableRow key={item.applicationId} className={STACKED.row}>
                    <TableCell className={cn(STACKED.lead, "md:px-4")}>
                      <Link
                        href={`/job/${item.jobId}`}
                        className='font-medium break-words hover:underline'
                      >
                        {item.title}
                      </Link>
                      <p className='text-muted-foreground break-words'>
                        {item.employer}
                        {item.hours ? ` · ${item.hours} hours` : ""}
                      </p>
                    </TableCell>
                    <TableCell data-label='Completed' className={STACKED.cell}>
                      {formatDateShort(item.completedAt)}
                    </TableCell>
                    <TableCell data-label='Method' className={STACKED.cell}>
                      {item.paymentMethod ?? "Not specified"}
                    </TableCell>
                    <TableCell
                      data-label='Amount'
                      className={cn(STACKED.cell, NUMBER, "font-medium")}
                    >
                      {money(item.amount)}
                    </TableCell>
                    <TableCell
                      data-label='Payment'
                      className={cn(STACKED.cell, "text-right md:px-4")}
                    >
                      <Button
                        size='sm'
                        variant={item.received ? "ghost" : "outline"}
                        aria-pressed={item.received}
                        disabled={isBusy}
                        onClick={() =>
                          payment.mutate({
                            applicationId: item.applicationId,
                            received: !item.received,
                          })
                        }
                      >
                        {item.received && <Check />}
                        {item.received ? "Received" : "Mark received"}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Panel>
        </>
      )}
    </main>
  );
}
