import { JobDetailSkeleton } from "@/components/page-skeletons";
import { listed, unlisted } from "@/lib/page-metadata";
import { getSession } from "@/lib/session";
import { SITE_NAME } from "@/lib/site";
import { findListedJob } from "@/modules/job/server/seo";
import type { Metadata } from "next";
import { findViewableJob } from "@/modules/job/server/access";
import JobDetailView from "@/modules/job/ui/views/job-detail-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";

export async function generateMetadata({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>): Promise<Metadata> {
  const { id } = await params;
  const found = await findListedJob(id);
  // A job that is not public gives nothing away, not even its title
  if (!found) return unlisted("Job");

  const description =
    found.summary ?? [found.area, found.pay].filter(Boolean).join(" · ");
  return {
    ...listed(found.title, description, `/job/${id}`),
    openGraph: {
      title: found.title,
      description,
      siteName: SITE_NAME,
      type: "website",
      url: `/job/${id}`,
    },
  };
}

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
  void getQueryClient().prefetchQuery(
    trpc.job.moreFromEmployer.queryOptions({ jobId: id })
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
