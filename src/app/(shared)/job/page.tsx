import {
  jobListPaging,
  parseJobFilters,
  toJobListInput,
} from "@/modules/job/config/job-list.config";
import JobView from "@/modules/job/ui/views/job-view";
import { getDistanceUnit } from "@/modules/location/server/unit";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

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

  void getQueryClient().prefetchInfiniteQuery(
    trpc.job.getAll.infiniteQueryOptions(
      toJobListInput(filters, unit),
      jobListPaging
    )
  );
  return (
    <HydrateClient>
      <JobView unit={unit} />
    </HydrateClient>
  );
}
