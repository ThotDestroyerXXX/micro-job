import { getSession } from "@/lib/session";
import { homeJobsInput, homeLocation } from "@/modules/home/config/home.config";
import Categories from "@/modules/home/ui/sections/category-section";
import HowItWorks from "@/modules/home/ui/sections/how-it-works-section";
import LatestJobs from "@/modules/home/ui/sections/latest-jobs-section";
import PostPrompt from "@/modules/home/ui/sections/post-prompt-section";
import SearchSection from "@/modules/home/ui/sections/search-section";
import { jobListPaging } from "@/modules/job/config/job-list.config";
import { getDistanceUnit } from "@/modules/location/server/unit";
import { getQueryClient, HydrateClient, trpc } from "@/trpc/server";

export const metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const session = await getSession();
  const unit = await getDistanceUnit();
  const near = homeLocation(session?.user);

  void getQueryClient().prefetchInfiniteQuery(
    trpc.job.getAll.infiniteQueryOptions(homeJobsInput(near), jobListPaging)
  );
  void getQueryClient().prefetchQuery(trpc.job.categoryCounts.queryOptions());

  return (
    <HydrateClient>
      <main className='mx-auto max-w-5xl space-y-10 p-4 sm:p-6'>
        <SearchSection initialUnit={unit} />
        <LatestJobs near={near} unit={unit} />
        <Categories />
        <HowItWorks />
        <PostPrompt />
      </main>
    </HydrateClient>
  );
}
