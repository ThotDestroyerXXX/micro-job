import { requireSession } from "@/lib/session";
import JobApplicationView from "@/modules/job/ui/views/job-application-view";
import { HydrateClient, trpc } from "@/trpc/server";

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  await requireSession();

  void trpc.job.getOwnJob.prefetch({ jobId: id });

  return (
    <HydrateClient>
      <JobApplicationView id={id} />
    </HydrateClient>
  );
}
