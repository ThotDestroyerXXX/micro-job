import { JobDetailSkeleton } from "@/components/page-skeletons";
import { getSession } from "@/lib/session";
import { findViewableJob } from "@/modules/job/server/access";
import JobDetailView from "@/modules/job/ui/views/job-detail-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const session = await getSession();
  // Checked before anything is streamed, so a missing job returns a real 404
  const viewer = session?.user;
  if (!(await findViewableJob(id, viewer?.id ?? null, viewer?.role))) {
    notFound();
  }

  void getQueryClient().prefetchQuery(
    trpc.job.getOne.queryOptions({ jobId: id })
  );
  return (
    <HydrateClient>
      <Suspense fallback={<JobDetailSkeleton />}>
        <JobDetailView
          id={id}
          userId={session?.user.id}
          isVerified={!!session?.user.emailVerified}
          isAdmin={viewer?.role === "admin"}
        />
      </Suspense>
    </HydrateClient>
  );
}
