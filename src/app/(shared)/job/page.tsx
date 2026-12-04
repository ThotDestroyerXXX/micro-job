import {
  DEFAULT_JOB_FILTERS,
  jobListPaging,
  toJobListInput,
} from "@/modules/job/config/job-list.config";
import JobView from "@/modules/job/ui/views/job-view";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export default function Page() {
  void getQueryClient().prefetchInfiniteQuery(
    trpc.job.getAll.infiniteQueryOptions(
      toJobListInput(DEFAULT_JOB_FILTERS),
      jobListPaging
    )
  );
  return (
    <HydrateClient>
      <JobView />
    </HydrateClient>
  );
}
