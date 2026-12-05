import { unlisted } from "@/lib/page-metadata";
import { requireSession } from "@/lib/session";
import { findEditableJob } from "@/modules/job/server/manage";
import EditJobView from "@/modules/job/ui/views/edit-job-view";
import { notFound } from "next/navigation";

export const metadata = unlisted("Edit job");

export default async function Page({
  params,
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  const { user } = await requireSession();
  const editable = await findEditableJob(id, user.id);
  if (!editable) notFound();

  return (
    // Starts again if somebody was accepted while the form was open
    <EditJobView key={String(editable.locked)} editable={editable} />
  );
}
