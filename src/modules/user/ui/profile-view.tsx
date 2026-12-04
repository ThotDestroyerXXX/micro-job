"use client";
import Link from "next/link";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Calendar, DollarSign, Flag, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import UserAvatar from "@/components/user-avatar";
import { areaLabel, formatDate } from "@/lib/utils";
import AccountActions from "@/modules/admin/ui/account-actions";
import NoteAction from "@/modules/admin/ui/note-action";
import BlockButton from "@/modules/block/ui/block-button";
import { useAdminActions } from "@/modules/admin/ui/use-admin-actions";
import RatingReviewsSection from "@/modules/profile/ui/sections/rating-reviews-section";
import ReportDialog from "@/modules/report/ui/report-dialog";
import { useTRPC } from "@/trpc/client";

export default function MemberProfileView({
  userId,
}: Readonly<{ userId: string }>) {
  const trpc = useTRPC();
  const { data } = useSuspenseQuery(trpc.user.profile.queryOptions({ userId }));
  const actions = useAdminActions();
  const { person, reputation, openJobs, availableDays, moderation, isSelf } =
    data;

  return (
    <div className='min-h-screen max-w-4xl mx-auto p-4 sm:p-6 space-y-6'>
      <Card className='py-6'>
        <CardContent className='space-y-4'>
          <div className='flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left'>
            <UserAvatar
              className='h-24 w-24'
              image={person.image}
              alt={person.name}
            />
            <div className='min-w-0 flex-1'>
              <h1 className='text-3xl font-bold break-words'>{person.name}</h1>
              <div className='mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-gray-600 sm:justify-start'>
                <span className='flex items-center gap-1'>
                  <Calendar className='h-4 w-4' />
                  Member since {formatDate(person.createdAt)}
                </span>
                {person.location && (
                  <span className='flex items-center gap-1 break-all'>
                    <MapPin className='h-4 w-4 shrink-0' />
                    {person.location}
                  </span>
                )}
              </div>
            </div>
            {isSelf ? (
              <Button asChild variant='outline' size='sm'>
                <Link href='/profile'>Edit my profile</Link>
              </Button>
            ) : (
              <div className='flex flex-wrap justify-center gap-1'>
                <BlockButton
                  userId={userId}
                  name={person.name}
                  blocked={data.blockedByMe}
                />
                <ReportDialog
                  targetType='user'
                  targetId={userId}
                  trigger={
                    <Button variant='ghost' size='sm' className='text-gray-500'>
                      <Flag />
                      Report
                    </Button>
                  }
                />
              </div>
            )}
          </div>
          {data.blockedByMe && (
            <p role='note' className='rounded-lg bg-gray-100 p-3 text-sm'>
              You blocked this member.
            </p>
          )}
          {person.bio && (
            <p className='whitespace-pre-line break-words text-gray-700'>
              {person.bio}
            </p>
          )}
          {!!person.skills?.length && (
            <ul className='flex flex-wrap gap-2'>
              {person.skills.map((skill) => (
                <li key={skill.name}>
                  <Badge
                    variant='secondary'
                    className='bg-blue-50 text-blue-700'
                  >
                    {skill.name} · {skill.years}y
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          <p className='text-sm text-gray-600'>
            {person.isAcceptingJobs === false
              ? "Not taking new work at the moment."
              : availableDays.length > 0
                ? `Available: ${availableDays.map((row) => row).join(", ")}`
                : "No weekly availability given."}
          </p>
          {moderation && !moderation.isAdmin && (
            <div className='flex flex-wrap items-center gap-3 border-t pt-4'>
              {moderation.banned && (
                <Badge variant='destructive'>Suspended</Badge>
              )}
              <AccountActions
                actions={actions}
                userId={userId}
                name={person.name}
                banned={moderation.banned}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <RatingReviewsSection
        reputation={reputation}
        isSelf={isSelf}
        viewerId={data.viewerId}
        reviewAction={
          moderation
            ? (review) => (
                <NoteAction
                  label='Remove Review'
                  title='Remove this review?'
                  description='It disappears and ratings are recalculated. Its author cannot write another.'
                  destructive
                  disabled={actions.isBusy}
                  run={(note) =>
                    actions.removeReview.mutateAsync({
                      applicationId: review.applicationId,
                      // The review was written by the other side
                      author: review.as === "worker" ? "employer" : "worker",
                      note,
                    })
                  }
                />
              )
            : undefined
        }
      />

      <Card className='py-6'>
        <CardHeader>
          <CardTitle>Open jobs</CardTitle>
        </CardHeader>
        <CardContent>
          {openJobs.length === 0 ? (
            <p className='text-gray-500'>No open jobs.</p>
          ) : (
            <ul className='divide-y'>
              {openJobs.map((job) => (
                <li key={job.id} className='py-3'>
                  <Link
                    href={`/job/${job.id}`}
                    className='font-medium break-words text-blue-600'
                  >
                    {job.title}
                  </Link>
                  <p className='flex flex-wrap gap-x-4 text-sm text-gray-600'>
                    <span className='flex items-center gap-1'>
                      <DollarSign className='h-3 w-3' />
                      {job.pay_amount}
                      {job.pay_type === "Hourly" && " / hour"}
                    </span>
                    <span className='flex items-center gap-1 break-all'>
                      <MapPin className='h-3 w-3 shrink-0' />
                      {areaLabel(job)}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
