"use client";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useTRPC } from "@/trpc/client";
import ActionPanel from "../components/detail/action-panel";
import EmployerPanel from "../components/detail/employer-panel";
import JobFacts from "../components/detail/job-facts";
import JobHeading from "../components/detail/job-heading";
import MoreJobs from "../components/detail/more-jobs";

export default function JobDetailView({
  id,
  userId,
  isVerified,
  isAdmin,
}: Readonly<{
  id: string;
  userId: string | undefined;
  isVerified: boolean;
  isAdmin: boolean;
}>) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(
    trpc.job.getOne.queryOptions({ jobId: id })
  );
  const isOwner = userId === data.user.id;

  return (
    <main className='mx-auto min-h-screen max-w-6xl p-4 sm:p-6'>
      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start'>
        <article className='min-w-0 divide-y rounded-md border bg-card'>
          <JobHeading
            data={data}
            canReport={!!userId && !isOwner}
            isAdmin={isAdmin}
          />
          <JobFacts data={data} />
          <MoreJobs
            jobId={id}
            title={
              isOwner
                ? "Your other open jobs"
                : `Other open jobs from ${data.user.name}`
            }
          />
        </article>
        <aside className='min-w-0 space-y-4 lg:sticky lg:top-24'>
          <ActionPanel
            data={data}
            isOwner={isOwner}
            isLoggedIn={!!userId}
            isVerified={isVerified}
          />
          <EmployerPanel employer={data.user} />
        </aside>
      </div>
    </main>
  );
}
