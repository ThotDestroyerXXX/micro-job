"use client";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDateShort } from "@/lib/utils";
import { useTRPC } from "@/trpc/client";
import AppealsTab from "./appeals-tab";
import Empty from "./empty";
import JobsTab from "./jobs-tab";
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
  const log = moderation.data?.actions ?? [];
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
          {log.length === 0 ? (
            <Empty text='Nothing has been done yet.' />
          ) : (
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
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
