"use client";
import { useQuery } from "@tanstack/react-query";
import PageHeader from "@/components/page-header";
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
  report,
  appeal,
}: Readonly<{
  initialTab: AdminTab;
  /** A report or appeal a notification led to */
  report?: string;
  appeal?: string;
}>) {
  const trpc = useTRPC();
  const actions = useAdminActions();
  const moderation = useQuery(trpc.admin.moderation.queryOptions());
  const waiting: Partial<Record<AdminTab, number>> = {
    reports: moderation.data?.openReports,
    appeals: moderation.data?.openAppeals,
  };

  return (
    <main className='mx-auto min-h-screen max-w-6xl space-y-4 p-4 sm:p-6'>
      <PageHeader
        title='Moderation'
        description='Every action asks for a reason, which is kept in the log.'
      />
      <Tabs defaultValue={initialTab}>
        <TabsList className='h-auto w-full flex-wrap justify-start gap-1 border bg-card p-1'>
          {ADMIN_TABS.map((tab) => (
            <TabsTrigger
              key={tab}
              value={tab}
              className='flex-none capitalize data-[state=active]:bg-accent data-[state=active]:shadow-none'
            >
              {tab}
              {!!waiting[tab] && ` (${waiting[tab]})`}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='reports' className='mt-2'>
          <ReportsTab actions={actions} linked={report} />
        </TabsContent>
        <TabsContent value='appeals' className='mt-2'>
          <AppealsTab actions={actions} linked={appeal} />
        </TabsContent>
        <TabsContent value='members' className='mt-2'>
          <MembersTab actions={actions} />
        </TabsContent>
        <TabsContent value='jobs' className='mt-2'>
          <JobsTab actions={actions} />
        </TabsContent>
        <TabsContent value='log' className='mt-2'>
          <LogTab />
        </TabsContent>
      </Tabs>
    </main>
  );
}
