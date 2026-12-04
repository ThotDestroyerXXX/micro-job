import {
  DEFAULT_JOB_FILTERS,
  toJobListInput,
} from "@/modules/job/config/job-list.config";
import JobView from "@/modules/job/ui/views/job-view";
import { HydrateClient, trpc } from "@/trpc/server";

export default function Page() {
  void trpc.job.getAll.prefetchInfinite(toJobListInput(DEFAULT_JOB_FILTERS));
  return (
    <HydrateClient>
      <JobView />
    </HydrateClient>
  );
}
