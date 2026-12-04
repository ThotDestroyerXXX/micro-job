import { getSession } from "@/lib/session";
import { findViewableJob } from "@/modules/job/server/access";
import JobDetailView from "@/modules/job/ui/views/job-detail-view";
import { HydrateClient, trpc } from "@/trpc/server";
import { notFound } from "next/navigation";

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const session = await getSession();
  if (!(await findViewableJob(id, session?.user.id ?? null))) notFound();

  void trpc.job.getOne.prefetch({ jobId: id });
  return (
    <HydrateClient>
      <JobDetailView id={id} userId={session?.user.id} />
    </HydrateClient>
  );
}
