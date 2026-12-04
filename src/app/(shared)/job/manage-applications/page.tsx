import { requireSession } from "@/lib/session";
import ManageApplicationView from "@/modules/job/ui/views/manage-application-view";
import { HydrateClient, trpc } from "@/trpc/server";

export default async function Page() {
  await requireSession();

  void trpc.job.getOwnJobs.prefetch();

  return (
    <HydrateClient>
      <ManageApplicationView />
    </HydrateClient>
  );
}
