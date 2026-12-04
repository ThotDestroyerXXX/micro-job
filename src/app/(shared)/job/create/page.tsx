import { requireSession } from "@/lib/session";
import CreateJobView from "@/modules/job/ui/views/create-job-view";
import { HydrateClient } from "@/trpc/server";

export default async function Page() {
  await requireSession();

  return (
    <HydrateClient>
      <CreateJobView />
    </HydrateClient>
  );
}
