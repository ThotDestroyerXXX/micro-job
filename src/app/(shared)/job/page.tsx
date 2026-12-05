import { listed } from "@/lib/page-metadata";
import { getSession } from "@/lib/session";
import {
  jobListPaging,
  parseJobFilters,
  toJobListInput,
} from "@/modules/job/config/job-list.config";
import JobView from "@/modules/job/ui/views/job-view";
import { getDistanceUnit } from "@/modules/location/server/unit";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

// Every search is the same page to a search engine
export const metadata = listed(
  "Find jobs",
  "Search small and local jobs by place, category, pay and your free days.",
  "/job"
);

/** Whether this visitor can filter by the days they are free. */
async function availabilityState() {
  if (!(await getSession())) return "guest";
  const marked = await getQueryClient().fetchQuery(
    trpc.profile.getUserAvailability.queryOptions()
  );
  return marked.length > 0 ? "set" : "unset";
}

export default async function Page({
  searchParams,
}: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const raw = await searchParams;
  const filters = parseJobFilters({
    get: (key) => {
      const value = raw[key];
      return (Array.isArray(value) ? value[0] : value) ?? null;
    },
  });
  const unit = await getDistanceUnit();
  const availability = await availabilityState();

  void getQueryClient().prefetchInfiniteQuery(
    trpc.job.getAll.infiniteQueryOptions(
      toJobListInput(filters, unit),
      jobListPaging
    )
  );
  return (
    <HydrateClient>
      <JobView unit={unit} availability={availability} />
    </HydrateClient>
  );
}
