import { unlisted } from "@/lib/page-metadata";
import { requireSession } from "@/lib/session";
import VerifyEmailNotice from "@/modules/auth/ui/components/verify-email-notice";
import { findEditableJob } from "@/modules/job/server/manage";
import CreateJobView from "@/modules/job/ui/views/create-job-view";
import { notFound } from "next/navigation";

export const metadata = unlisted("Post a job");

export default async function Page({
  searchParams,
}: Readonly<{ searchParams: Promise<{ from?: string | string[] }> }>) {
  const { user } = await requireSession();
  if (!user.emailVerified) {
    return <VerifyEmailNotice title='Verify your email to post a job' />;
  }

  // "Duplicate" starts the form from one of the user's own jobs
  const { from } = await searchParams;
  let source;
  if (typeof from === "string") {
    source = await findEditableJob(from, user.id);
    if (!source) notFound();
  }

  return (
    <CreateJobView key={source?.job.id ?? "new"} source={source ?? undefined} />
  );
}
