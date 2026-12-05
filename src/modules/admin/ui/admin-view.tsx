"use client";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useTRPC } from "@/trpc/client";
import AppealsTab from "./appeals-tab";
import JobsTab from "./jobs-tab";
import LogTab from "./log-tab";
import MembersTab from "./members-tab";
import ReportsTab from "./reports-tab";
import { ADMIN_TABS, AdminTab } from "./tabs";
import { useAdminActions } from "./use-admin-actions";

export default function AdminView({
  initialTab,
}: Readonly<{ initialTab: AdminTab }>) {
  const trpc = useTRPC();
  const actions = useAdminActions();
  const moderation = useQuery(trpc.admin.moderation.queryOptions());
  const waiting: Partial<Record<AdminTab, number>> = {
    reports: moderation.data?.openReports,
    appeals: moderation.data?.openAppeals,
  };

  return (
    <div className='min-h-screen max-w-4xl mx-auto p-4 sm:p-6 space-y-6'>
      <h1 className='text-3xl font-bold text-gray-900'>Moderation</h1>
      <Tabs defaultValue={initialTab}>
        <TabsList className='grid h-full w-full grid-cols-3 sm:grid-cols-5 bg-white shadow'>
          {ADMIN_TABS.map((tab) => (
            <TabsTrigger key={tab} value={tab} className='capitalize'>
              {tab}
              {!!waiting[tab] && ` (${waiting[tab]})`}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='reports' className='mt-4'>
          <ReportsTab actions={actions} />
        </TabsContent>
        <TabsContent value='appeals' className='mt-4'>
          <AppealsTab actions={actions} />
        </TabsContent>
        <TabsContent value='members' className='mt-4'>
          <MembersTab actions={actions} />
        </TabsContent>
        <TabsContent value='jobs' className='mt-4'>
          <JobsTab actions={actions} />
        </TabsContent>

        <TabsContent value='log' className='mt-4'>
          <LogTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
