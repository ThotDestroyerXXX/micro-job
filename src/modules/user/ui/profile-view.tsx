"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Flag } from "lucide-react";
import { Panel } from "@/components/panel";
import Rating from "@/components/rating";
import StatusBadge from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import UserAvatar from "@/components/user-avatar";
import { DAYS } from "@/db/enums";
import { formatDate } from "@/lib/utils";
import AccountActions from "@/modules/admin/ui/account-actions";
import NoteAction from "@/modules/admin/ui/note-action";
import { useAdminActions } from "@/modules/admin/ui/use-admin-actions";
import BlockButton from "@/modules/block/ui/block-button";
import { years } from "@/modules/profile/ui/components/years-select";
import ReviewsSection from "@/modules/profile/ui/sections/reviews-section";
import ReportDialog from "@/modules/report/ui/report-dialog";
import { useTRPC } from "@/trpc/client";
import type { PublicProfile } from "../server/profile";
import OpenJobs from "./open-jobs";

function Part({
  title,
  children,
}: Readonly<{ title: string; children: React.ReactNode }>) {
  return (
    <div className='space-y-1 p-4 text-sm'>
      <h2 className='font-semibold'>{title}</h2>
      {children}
    </div>
  );
}

function freeDaysText({ person, availableDays }: PublicProfile) {
  if (person.isAcceptingJobs === false) {
    return "Not taking new work at the moment.";
  }
  if (availableDays.length === 0) return "No weekly availability given.";
  // In the order of the week, however they were saved
  return `Free on ${DAYS.filter((day) => availableDays.includes(day)).join(", ")}`;
}

/** Who this is, at a glance, and what can be done about them. */
function About({
  profile,
  actions,
}: Readonly<{
  profile: PublicProfile;
  actions: ReturnType<typeof useAdminActions>;
}>) {
  const { person, reputation, moderation, isSelf } = profile;
  const skills = person.skills ?? [];

  return (
    <div className='divide-y rounded-md border bg-card'>
      <div className='flex items-center gap-3 p-4 lg:flex-col lg:text-center'>
        <UserAvatar
          className='size-16 lg:size-24'
          image={person.image}
          alt={person.name}
        />
        <div className='min-w-0'>
          <h1 className='text-xl font-semibold break-words'>{person.name}</h1>
          <p className='text-sm text-muted-foreground'>
            Member since {formatDate(person.createdAt)}
          </p>
          {person.location && (
            <p className='text-sm break-words text-muted-foreground'>
              {person.location}
            </p>
          )}
        </div>
      </div>
      <dl className='space-y-1 p-4 text-sm'>
        {(
          [
            ["As a worker", reputation.worker],
            ["As an employer", reputation.employer],
          ] as const
        ).map(([label, record]) => (
          <div key={label} className='flex flex-wrap justify-between gap-x-3'>
            <dt className='text-muted-foreground'>{label}</dt>
            <dd>
              <Rating value={record.rating} />
            </dd>
          </div>
        ))}
      </dl>
      {skills.length > 0 && (
        <Part title='Skills'>
          <ul>
            {skills.map((skill) => (
              <li key={skill.name} className='break-words'>
                {skill.name}
                <span className='text-muted-foreground'>
                  {" "}
                  · {years(skill.years)}
                </span>
              </li>
            ))}
          </ul>
        </Part>
      )}
      <Part title='Availability'>
        <p>{freeDaysText(profile)}</p>
      </Part>
      <div className='flex flex-wrap gap-2 p-4 empty:hidden'>
        {isSelf ? (
          <Button asChild variant='outline' size='sm'>
            <Link href='/profile'>Edit my profile</Link>
          </Button>
        ) : (
          <>
            <BlockButton
              userId={person.id}
              name={person.name}
              blocked={profile.blockedByMe}
            />
            <ReportDialog
              targetType='user'
              targetId={person.id}
              trigger={
                <Button
                  variant='ghost'
                  size='sm'
                  className='text-muted-foreground'
                >
                  <Flag />
                  Report
                </Button>
              }
            />
          </>
        )}
        {profile.blockedByMe && (
          <p role='note' className='w-full rounded-md bg-muted p-3 text-sm'>
            You blocked this member.
          </p>
        )}
      </div>
      {moderation && !moderation.isAdmin && (
        <Part title='Moderation'>
          <div className='flex flex-wrap items-center gap-2 pt-1'>
            {moderation.banned && (
              <StatusBadge tone='bad'>Suspended</StatusBadge>
            )}
            <AccountActions
              actions={actions}
              userId={person.id}
              name={person.name}
              banned={moderation.banned}
            />
          </div>
        </Part>
      )}
    </div>
  );
}

export default function MemberProfileView({
  userId,
}: Readonly<{ userId: string }>) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.user.profile.queryOptions({ userId }));
  const actions = useAdminActions();
  const { person, reputation, moderation, isSelf } = data;

  return (
    <main className='mx-auto min-h-screen max-w-5xl p-4 sm:p-6'>
      <div className='grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start'>
        {/* First in the page, so that the name leads; at the side when wide */}
        <aside className='min-w-0 lg:order-2'>
          <About profile={data} actions={actions} />
        </aside>
        <div className='min-w-0 space-y-4'>
          <Panel title='About'>
            {person.bio ? (
              <p className='p-4 text-sm break-words whitespace-pre-line'>
                {person.bio}
              </p>
            ) : (
              <p className='p-4 text-sm text-muted-foreground'>
                Nothing written yet.
              </p>
            )}
          </Panel>
          <OpenJobs userId={userId} profile={data} />
          <ReviewsSection
            reputation={reputation}
            isSelf={isSelf}
            userId={userId}
            viewerId={data.viewerId}
            reviewAction={
              moderation
                ? (review) => (
                    <NoteAction
                      label='Remove review'
                      title='Remove this review?'
                      description='It disappears and ratings are recalculated. Its author cannot write another.'
                      destructive
                      disabled={actions.isBusy}
                      run={(note) =>
                        actions.removeReview.mutateAsync({
                          applicationId: review.applicationId,
                          // The review was written by the other side
                          author:
                            review.as === "worker" ? "employer" : "worker",
                          note,
                        })
                      }
                    />
                  )
                : undefined
            }
          />
        </div>
      </div>
    </main>
  );
}
