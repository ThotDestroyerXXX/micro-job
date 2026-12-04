import { Card } from "@/components/ui/card";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Briefcase, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { getJobStatus } from "../../../utils/job-status";
import ManageJobCard from "../../components/manage-applications/manage-job-card";
import type { InferSelectModel } from "drizzle-orm";
import type { job } from "@/db/schema";

interface JobTabsDisplayProps {
  activeTab: string;
  onTabChange: (value: string) => void;
  filteredJobs: (InferSelectModel<typeof job> & {
    acceptedCount: number;
    pendingCount: number;
    applicationCount: number;
    workingCount: number;
    historyCount: number;
  })[];
  allJobs: (InferSelectModel<typeof job> & {
    acceptedCount: number;
    pendingCount: number;
    applicationCount: number;
    workingCount: number;
    historyCount: number;
  })[];
}

export default function JobTabsDisplay({
  activeTab,
  onTabChange,
  filteredJobs,
  allJobs,
}: Readonly<JobTabsDisplayProps>) {
  const getTabCount = (tabType: string) => {
    if (tabType === "all") return allJobs.length;
    // The same rule that labels each card, so counts and badges agree
    return allJobs.filter(
      (j) =>
        getJobStatus(
          j.expires_at,
          j.end_date,
          j.acceptedCount,
          j.is_active,
          j.workingCount
        ).status === tabType
    ).length;
  };

  return (
    <Tabs value={activeTab} onValueChange={onTabChange} className='mb-6'>
      <TabsList className='grid w-full sm:grid-cols-5 grid-cols-2 h-full bg-white shadow-lg border-0'>
        <TabsTrigger
          value='all'
          className='data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700'
        >
          All Jobs ({getTabCount("all")})
        </TabsTrigger>
        <TabsTrigger
          value='active'
          className='data-[state=active]:bg-green-50 data-[state=active]:text-green-700'
        >
          Active ({getTabCount("active")})
        </TabsTrigger>
        <TabsTrigger
          value='closed'
          className='data-[state=active]:bg-gray-100 data-[state=active]:text-gray-800'
        >
          Closed ({getTabCount("closed")})
        </TabsTrigger>
        <TabsTrigger
          value='completed'
          className='data-[state=active]:bg-blue-50 data-[state=active]:text-blue-700'
        >
          Completed ({getTabCount("completed")})
        </TabsTrigger>
        <TabsTrigger
          value='expired'
          className='data-[state=active]:bg-red-50 data-[state=active]:text-red-700'
        >
          Expired ({getTabCount("expired")})
        </TabsTrigger>
      </TabsList>

      <TabsContent value={activeTab} className='mt-6'>
        {/* Jobs Grid */}
        {filteredJobs.length === 0 ? (
          <Card className='border-0 shadow-lg bg-white p-16 text-center'>
            <Briefcase className='h-16 w-16 mx-auto mb-6 text-gray-400' />
            <h3 className='text-2xl font-bold text-gray-600 mb-4'>
              {activeTab === "all" ? "No jobs found" : `No ${activeTab} jobs`}
            </h3>
            <p className='text-gray-500 mb-6'>
              {activeTab === "all"
                ? "Get started by posting your first job"
                : `You don't have any ${activeTab} jobs yet`}
            </p>
            {activeTab === "all" && (
              <Button
                asChild
                className='mx-auto bg-gradient-to-r from-blue-600 to-purple-600'
              >
                <Link href='/job/create'>
                  <Plus className='h-4 w-4 mr-2' />
                  Post Your First Job
                </Link>
              </Button>
            )}
          </Card>
        ) : (
          <div className='grid grid-cols-1 lg:grid-cols-2 gap-6'>
            {filteredJobs.map((job) => (
              <ManageJobCard key={job.id} jobs={job} />
            ))}
          </div>
        )}
      </TabsContent>
    </Tabs>
  );
}
