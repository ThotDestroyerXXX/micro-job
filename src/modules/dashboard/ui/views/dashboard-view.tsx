"use client";
import { useSuspenseQuery } from "@tanstack/react-query";
import type { DistanceUnit } from "@/lib/geo";
import { useTRPC } from "@/trpc/client";
import type { DashboardProfile } from "../../utils/profile";
import DashboardHeader from "../sections/dashboard-header-section";
import GettingStarted from "../sections/getting-started-section";
import NeedsActionSection from "../sections/needs-action-section";
import PostedJobsSection from "../sections/posted-jobs-section";
import RecentActivity from "../sections/recent-activity-section";
import RecommendedJob from "../sections/recommended-job-section";
import {
  CalendarPanel,
  CompletionPanel,
  EarningsPanel,
  ProfilePanel,
  ShortcutsPanel,
} from "../sections/side-sections";
import UpcomingJob from "../sections/upcoming-job-section";

export default function DashboardView({
  profile,
  unit,
}: Readonly<{ profile: DashboardProfile; unit: DistanceUnit }>) {
  const trpc = useTRPC();
  const {
    data: { isNew },
  } = useSuspenseQuery(trpc.dashboard.getDashboardData.queryOptions());

  return (
    <main className='mx-auto min-h-screen max-w-7xl space-y-6 p-4 sm:p-6'>
      <DashboardHeader name={profile.name} isNew={isNew} />
      <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start'>
        <div className='min-w-0 space-y-6'>
          {isNew ? (
            <>
              <GettingStarted profile={profile} />
              <RecommendedJob unit={unit} hideWhenEmpty />
            </>
          ) : (
            <>
              <NeedsActionSection />
              <UpcomingJob />
              <PostedJobsSection />
              <RecentActivity />
              <RecommendedJob unit={unit} />
            </>
          )}
        </div>
        <aside className='min-w-0 space-y-6'>
          <ProfilePanel profile={profile} />
          {/* A newcomer's getting-started list already says what is missing */}
          {!isNew && <CompletionPanel profile={profile} />}
          {!isNew && <EarningsPanel />}
          <ShortcutsPanel />
          {!isNew && <CalendarPanel />}
        </aside>
      </div>
    </main>
  );
}
