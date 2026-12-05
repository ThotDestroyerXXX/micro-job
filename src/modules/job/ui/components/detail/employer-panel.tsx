"use client";
import { Panel } from "@/components/panel";
import Rating from "@/components/rating";
import UserAvatar from "@/components/user-avatar";
import { formatDateShort } from "@/lib/utils";
import type { JobPageData } from "./types";

export default function EmployerPanel({
  employer,
}: Readonly<{ employer: JobPageData["user"] }>) {
  const facts = [
    ["Member since", formatDateShort(employer.createdAt)],
    ["Jobs posted", employer.totalPostedJobs],
    ["Work completed", employer.completedCount],
    ["Cancelled by them", employer.cancelledCount],
  ] as const;

  return (
    <Panel
      title='Posted by'
      href={`/users/${employer.id}`}
      linkLabel='View profile'
    >
      <div className='space-y-3 p-4 text-sm'>
        <div className='flex items-center gap-3'>
          <UserAvatar image={employer.image} alt='' />
          <div className='min-w-0'>
            <p className='font-medium break-words'>{employer.name}</p>
            <Rating
              value={employer.employerRating}
              count={employer.reviewCount}
            />
          </div>
        </div>
        {employer.bio && (
          <p className='line-clamp-3 break-words text-muted-foreground'>
            {employer.bio}
          </p>
        )}
      </div>
      <dl className='divide-y border-t text-sm'>
        {facts.map(([label, value]) => (
          <div key={label} className='flex justify-between gap-3 px-4 py-2'>
            <dt className='text-muted-foreground'>{label}</dt>
            <dd className='font-medium'>{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
