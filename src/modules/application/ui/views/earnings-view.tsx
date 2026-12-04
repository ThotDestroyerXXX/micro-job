"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import { useApplicationActions } from "../../hooks/use-application-actions";

const money = (amount: number) => `$${amount.toFixed(2)}`;

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export default function EarningsView() {
  const trpc = useTRPC();
  const {
    data: { items, months },
  } = useSuspenseQuery(trpc.application.earnings.queryOptions());
  const { payment, isBusy } = useApplicationActions();

  const total = months.reduce((sum, month) => sum + month.total, 0);
  const received = months.reduce((sum, month) => sum + month.received, 0);

  return (
    <div className='min-h-screen max-w-4xl mx-auto p-4 sm:p-6 space-y-6'>
      <div>
        <h1 className='text-3xl font-bold text-gray-900 mb-2'>Earnings</h1>
        <p className='text-gray-600'>
          Completed work. You are paid directly by the employer; mark it here
          when the money arrives.
        </p>
      </div>

      {items.length === 0 ? (
        <Card className='p-12 text-center border-0 shadow-lg bg-white items-center'>
          <DollarSign className='h-12 w-12 text-gray-300' />
          <p className='text-gray-600'>No completed work yet.</p>
          <Button asChild>
            <Link href='/applications'>My applications</Link>
          </Button>
        </Card>
      ) : (
        <>
          <dl className='grid grid-cols-1 sm:grid-cols-3 gap-4'>
            {[
              { label: "Total earned", value: total },
              { label: "Payment received", value: received },
              { label: "Awaiting payment", value: total - received },
            ].map(({ label, value }) => (
              <div key={label} className='rounded-xl bg-white p-4 shadow'>
                <dt className='text-sm text-gray-600'>{label}</dt>
                <dd className='text-2xl font-bold text-gray-900'>
                  {money(value)}
                </dd>
              </div>
            ))}
          </dl>

          <Card className='border-0 shadow-lg bg-white py-5'>
            <CardHeader>
              <CardTitle>By month</CardTitle>
            </CardHeader>
            <CardContent className='overflow-x-auto'>
              <table className='w-full text-sm'>
                <thead className='text-left text-gray-600'>
                  <tr>
                    <th className='py-2 pr-3 font-medium'>Month</th>
                    <th className='py-2 pr-3 font-medium'>Jobs</th>
                    <th className='py-2 pr-3 text-right font-medium'>Earned</th>
                    <th className='py-2 text-right font-medium'>Received</th>
                  </tr>
                </thead>
                <tbody>
                  {months.map((month) => (
                    <tr key={month.month} className='border-t'>
                      <td className='py-2 pr-3'>{monthName(month.month)}</td>
                      <td className='py-2 pr-3'>{month.jobs}</td>
                      <td className='py-2 pr-3 text-right'>
                        {money(month.total)}
                      </td>
                      <td className='py-2 text-right'>
                        {money(month.received)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          <ul className='space-y-3'>
            {items.map((item) => (
              <li
                key={item.applicationId}
                className='flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-4 shadow'
              >
                <div className='min-w-0'>
                  <Link
                    href={`/job/${item.jobId}`}
                    className='font-medium break-words hover:underline'
                  >
                    {item.title}
                  </Link>
                  <p className='text-sm text-gray-600'>
                    {item.employer} · {formatDateShort(item.completedAt)} ·{" "}
                    {item.paymentMethod}
                    {item.hours && ` · ${item.hours} hours`}
                  </p>
                </div>
                <div className='flex items-center gap-3'>
                  <span className='font-semibold'>{money(item.amount)}</span>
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
                    {item.received ? "Received ✓" : "Mark Received"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
