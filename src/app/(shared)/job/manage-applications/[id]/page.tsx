import { PageSkeleton } from "@/components/page-skeletons";
import { requireSession } from "@/lib/session";
import { findViewableJob } from "@/modules/job/server/access";
import JobApplicationView from "@/modules/job/ui/views/job-application-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const { user } = await requireSession();
  const found = await findViewableJob(id, user.id);
  if (found?.userId !== user.id) notFound();

  void getQueryClient().prefetchQuery(
    trpc.job.getOwnJob.queryOptions({ jobId: id })
  );

  return (
    <HydrateClient>
      <Suspense fallback={<PageSkeleton />}>
        <JobApplicationView id={id} />
      </Suspense>
    </HydrateClient>
  );
}
