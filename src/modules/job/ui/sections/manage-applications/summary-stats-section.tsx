"use client";
import { Card, CardContent } from "@/components/ui/card";
import { useTRPC } from "@/trpc/client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { SUMMARY_STATS } from "@/modules/job/constants/summary-stats";
import { STAT_COLORS } from "@/modules/job/constants/stat-colors";

export default function SummaryStats() {
  const trpc = useTRPC();
  const {
    data: { summary },
  } = useSuspenseQuery(trpc.job.getOwnJobs.queryOptions());

  return (
    <div className='grid grid-cols-2 md:grid-cols-4 gap-6 mb-8'>
      {SUMMARY_STATS.map((stat) => {
        const Icon = stat.icon;
        const value = summary[stat.key];
        const colors = STAT_COLORS[stat.colorClass];
        return (
          <Card key={stat.label} className='border-0 shadow-lg bg-white'>
            <CardContent className=' text-center p-0'>
              <div
                className={`w-12 h-12 ${colors.circle} rounded-full flex items-center justify-center mx-auto mb-3`}
              >
                <Icon className={`h-6 w-6 ${colors.icon}`} />
              </div>
              <div className={`text-3xl font-bold ${colors.value} mb-1`}>
                {value}
              </div>
              <div className={`text-sm ${colors.label}`}>{stat.label}</div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
